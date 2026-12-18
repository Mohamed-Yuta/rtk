#!/usr/bin/env python3
"""
Test de connexion GNSS / RTK generique (toutes marques).

Se connecte a un recepteur GNSS (Spectra, CHCNAV, Trimble, Stonex, South,
Emlid, Tersus, u-blox, ...) et verifie qu'il emet bien un flux exploitable,
puis decode la position quel que soit le "dialecte" du constructeur :

  NMEA standard (tout talker GP/GN/GL/GA/GB/BD/GQ) :
      GGA, GNS, RMC, GST, GSA, GSV, ZDA, VTG
  Proprietaires :
      $PASHR,POS / $PASHR,RID   Spectra / Ashtech / ProMark / Magellan
      $PTNL,GGK                 Trimble (et clones)
  Flux binaires (detectes et signales, pas decodes) :
      RTCM 3, u-blox UBX, NovAtel/Unicore OEM, Septentrio SBF

Transports :
  bt      Bluetooth classique SPP. Windows : scan + SDP + test de chaque
          port SPP (via WinRT, aucun appairage manuel requis).
          Linux : socket RFCOMM (adresse + canal).
  serie   Port COM / tty (cable USB ou port COM Bluetooth appaire).
  tcp     Recepteur expose en TCP (Wi-Fi, passerelle, ser2net...).
  fichier Rejouer un journal NMEA enregistre.

Exemples :
  python tools/test_connexion_gnss.py bt --scan
  python tools/test_connexion_gnss.py bt                     # auto : 1er recepteur GNSS trouve
  python tools/test_connexion_gnss.py bt --appareil SP60 --duree 30
  python tools/test_connexion_gnss.py bt --adresse 68:0A:E2:52:61:5D --brut
  python tools/test_connexion_gnss.py bt --appareil SP60 --activer-nmea
  python tools/test_connexion_gnss.py serie --port COM5 --baud auto
  python tools/test_connexion_gnss.py tcp --hote 192.168.1.50 --port-tcp 9001
  python tools/test_connexion_gnss.py fichier journal.nmea

Dependances :
  pip install pyserial                                  (transport serie)
  pip install winrt-runtime winrt-Windows.Devices.Bluetooth \
      winrt-Windows.Devices.Bluetooth.Rfcomm winrt-Windows.Devices.Enumeration \
      winrt-Windows.Networking winrt-Windows.Networking.Sockets \
      winrt-Windows.Storage.Streams winrt-Windows.Foundation \
      winrt-Windows.Foundation.Collections            (Bluetooth sous Windows)

Code de sortie : 0 = position recue, 1 = recepteur vivant sans position,
2 = aucune donnee exploitable / echec de connexion.
"""

from __future__ import annotations

import argparse
import asyncio
import json
import re
import socket
import sys
import time
from collections import Counter
from dataclasses import dataclass, field, asdict
from typing import Optional

# --------------------------------------------------------------------------
# Profils constructeurs
# --------------------------------------------------------------------------

# Motifs de nom Bluetooth -> marque. Sert a l'auto-selection et au rapport.
MOTIFS_MARQUES: list[tuple[str, str]] = [
    (r"^(SP\d{2,3}|ProMark|PM\d|MobileMapper|SP60|SP80|SP85|SP90)", "Spectra / Ashtech"),
    (r"^(i\d{2}|X\d{1,2}|LT\d{3}|CHC|M6|B5)", "CHCNAV"),
    (r"^(R\d{1,2}|Trimble|DA\d|Catalyst)", "Trimble"),
    (r"^(S\d{3}|Stonex)", "Stonex"),
    (r"^(Galaxy|G\d|South|Inno)", "South"),
    (r"^(Reach|Emlid)", "Emlid"),
    (r"^(Oscar|David|Tersus)", "Tersus"),
    (r"^(GS\d{2}|Leica|Zeno)", "Leica"),
    (r"^(Hiper|HiPer|Topcon|Sokkia|GRX)", "Topcon / Sokkia"),
    (r"^(Altus|APS|Septentrio)", "Septentrio"),
    (r"^(ublox|u-blox|ZED|simpleRTK|ArduSimple|RTK2B)", "u-blox"),
    (r"^(Geode|Juniper)", "Juniper Geode"),
    (r"^(Arrow|EOS)", "Eos Arrow"),
    (r"(GNSS|GPS|RTK)", "GNSS generique"),
]

# Commandes d'activation NMEA (GGA + GST + RMC a 1 Hz) par famille.
# {port} est remplace par le port du recepteur qui nous parle.
# Seule la famille Ashtech/Spectra est VERIFIEE sur materiel (SP60 fw 3.81).
COMMANDES_ACTIVATION: dict[str, list[str]] = {
    "Spectra / Ashtech": [
        "PASHS,NME,GGA,{port},ON,1",
        "PASHS,NME,GST,{port},ON,1",
        "PASHS,NME,RMC,{port},ON,1",
    ],
}

FIX_LIBELLES = {
    0: "aucun fix",
    1: "autonome (GPS seul)",
    2: "DGPS / SBAS",
    3: "PPS",
    4: "RTK FIXE",
    5: "RTK FLOTTANT",
    6: "estime (dead reckoning)",
    7: "saisie manuelle",
    8: "simulation",
}


def detecter_marque(nom: Optional[str]) -> Optional[str]:
    if not nom:
        return None
    for motif, marque in MOTIFS_MARQUES:
        if re.search(motif, nom, re.IGNORECASE):
            return marque
    return None


def avec_checksum(corps: str) -> bytes:
    c = 0
    for ch in corps:
        c ^= ord(ch)
    return f"${corps}*{c:02X}\r\n".encode("ascii")


# --------------------------------------------------------------------------
# Analyseur universel
# --------------------------------------------------------------------------

@dataclass
class Fix:
    source: str
    qualite: int
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    altitude: Optional[float] = None
    satellites: Optional[int] = None
    hdop: Optional[float] = None
    age_correction: Optional[float] = None
    precision_h_m: Optional[float] = None
    heure_utc: Optional[str] = None


@dataclass
class Statistiques:
    octets: int = 0
    lignes: int = 0
    checksums_ok: int = 0
    checksums_ko: int = 0
    types: Counter = field(default_factory=Counter)
    binaires: Counter = field(default_factory=Counter)
    satellites_visibles: Optional[int] = None
    identification: Optional[str] = None
    port_recepteur: Optional[str] = None
    premier_octet_s: Optional[float] = None


def _f(v: str) -> Optional[float]:
    try:
        return float(v) if v != "" else None
    except ValueError:
        return None


def _i(v: str) -> Optional[int]:
    try:
        return int(v) if v != "" else None
    except ValueError:
        return None


def coord_nmea(valeur: str, hemi: str) -> Optional[float]:
    """ddmm.mmmm / dddmm.mmmm -> degres decimaux."""
    if not valeur or "." not in valeur:
        return None
    try:
        point = valeur.index(".")
        deg = float(valeur[: point - 2])
        minutes = float(valeur[point - 2:])
    except ValueError:
        return None
    d = deg + minutes / 60.0
    return -d if hemi in ("S", "W") else d


# Modes GNS (un caractere par constellation) -> qualite GGA.
_GNS_VERS_QUALITE = {"R": 4, "F": 5, "D": 2, "P": 3, "A": 1, "E": 6, "M": 7, "S": 8, "N": 0}
# $PASHR,POS mode -> qualite GGA.
_ASHTECH_VERS_QUALITE = {0: 1, 1: 2, 2: 5, 3: 4, 9: 2}
# $PTNL,GGK qualite -> qualite GGA.
_TRIMBLE_VERS_QUALITE = {0: 0, 1: 1, 2: 5, 3: 4, 4: 2, 5: 2}

# Qualites GGA classees du pire au meilleur.
RANG_QUALITE = [0, 8, 7, 6, 1, 3, 2, 5, 4]

# Signatures binaires courantes.
_SIGNATURES = [
    (b"\xb5\x62", "u-blox UBX"),
    (b"\xaa\x44\x12", "NovAtel / Unicore OEM"),
    (b"\xaa\x44\xb5", "Unicore (court)"),
    (b"$@", "Septentrio SBF"),
]


class AnalyseurGnss:
    def __init__(self) -> None:
        self.stats = Statistiques()
        self._tampon = bytearray()
        self.dernier_fix: Optional[Fix] = None
        self.meilleur_fix: Optional[Fix] = None
        self._precision_gst: Optional[tuple[float, float]] = None  # (valeur, horodatage)

    # -- entree brute -------------------------------------------------------
    def alimenter(self, donnees: bytes) -> list[tuple[str, Optional[Fix]]]:
        """Ajoute des octets, renvoie [(ligne, fix_eventuel)]."""
        if self.stats.premier_octet_s is None and donnees:
            self.stats.premier_octet_s = time.monotonic()
        self.stats.octets += len(donnees)
        self._detecter_binaire(donnees)
        self._tampon.extend(donnees)
        sorties = []
        while True:
            fin = self._tampon.find(b"\n")
            if fin < 0:
                if len(self._tampon) > 8192:  # flux binaire sans fin de ligne
                    del self._tampon[:-512]
                break
            brut = bytes(self._tampon[:fin])
            del self._tampon[: fin + 1]
            # Ignorer un eventuel prefixe binaire / fin de trame tronquee.
            debut = max(brut.rfind(b"$"), brut.rfind(b"!"))
            if debut < 0:
                continue
            ligne = brut[debut:].decode("ascii", errors="replace").strip()
            if ligne:
                sorties.append((ligne, self.traiter_ligne(ligne)))
        return sorties

    def _detecter_binaire(self, donnees: bytes) -> None:
        for sig, nom in _SIGNATURES:
            if sig in donnees:
                self.stats.binaires[nom] += donnees.count(sig)
        # RTCM3 : 0xD3 + 6 bits a zero + longueur 10 bits.
        i = donnees.find(b"\xd3")
        while 0 <= i < len(donnees) - 2:
            if donnees[i + 1] & 0xFC == 0:
                self.stats.binaires["RTCM 3"] += 1
            i = donnees.find(b"\xd3", i + 1)

    # -- trame NMEA ---------------------------------------------------------
    def traiter_ligne(self, ligne: str) -> Optional[Fix]:
        self.stats.lignes += 1
        corps = ligne[1:]
        if "*" in corps:
            corps, _, cs = corps.partition("*")
            calc = 0
            for ch in corps:
                calc ^= ord(ch)
            if cs[:2].upper() != f"{calc:02X}":
                self.stats.checksums_ko += 1
                return None
            self.stats.checksums_ok += 1
        champs = corps.split(",")
        adresse = champs[0]

        if adresse.startswith("P"):  # proprietaire
            cle = adresse if len(champs) < 2 else f"{adresse},{champs[1]}"
            self.stats.types[cle] += 1
            if adresse == "PASHR" and len(champs) > 1:
                if champs[1] == "POS":
                    return self._enregistrer(self._ashtech_pos(champs))
                if champs[1] == "RID":
                    self.stats.identification = ",".join(champs[2:6])
                if champs[1] == "PRT" and len(champs) > 2:
                    self.stats.port_recepteur = champs[2]
            if adresse == "PTNL" and len(champs) > 1 and champs[1] == "GGK":
                return self._enregistrer(self._trimble_ggk(champs))
            return None

        type_trame = adresse[-3:]
        self.stats.types[type_trame] += 1
        if type_trame == "GGA":
            return self._enregistrer(self._gga(champs))
        if type_trame == "GNS":
            return self._enregistrer(self._gns(champs))
        if type_trame == "GST" and len(champs) > 7:
            lat, lon = _f(champs[6]), _f(champs[7])
            if lat is not None and lon is not None:
                self._precision_gst = ((lat ** 2 + lon ** 2) ** 0.5, time.monotonic())
        if type_trame == "GSV" and len(champs) > 3:
            n = _i(champs[3])
            if n is not None:
                self.stats.satellites_visibles = max(n, self.stats.satellites_visibles or 0)
        if type_trame == "RMC" and len(champs) > 6 and champs[2] == "A":
            fix = Fix("RMC", 1, coord_nmea(champs[3], champs[4]),
                      coord_nmea(champs[5], champs[6]), heure_utc=champs[1])
            if self.dernier_fix is None or self.dernier_fix.source == "RMC":
                return self._enregistrer(fix)
        return None

    def _precision(self) -> Optional[float]:
        if self._precision_gst and time.monotonic() - self._precision_gst[1] < 5:
            return round(self._precision_gst[0], 3)
        return None

    def _gga(self, c: list[str]) -> Optional[Fix]:
        if len(c) < 10:
            return None
        return Fix("GGA", _i(c[6]) or 0, coord_nmea(c[2], c[3]), coord_nmea(c[4], c[5]),
                   _f(c[9]), _i(c[7]), _f(c[8]),
                   _f(c[13]) if len(c) > 13 else None, self._precision(), c[1])

    def _gns(self, c: list[str]) -> Optional[Fix]:
        if len(c) < 10:
            return None
        modes = c[6] or "N"
        qualite = max((_GNS_VERS_QUALITE.get(m, 0) for m in modes), key=RANG_QUALITE.index)
        return Fix("GNS", qualite, coord_nmea(c[2], c[3]), coord_nmea(c[4], c[5]),
                   _f(c[9]), _i(c[7]), _f(c[8]),
                   _f(c[11]) if len(c) > 11 else None, self._precision(), c[1])

    def _ashtech_pos(self, c: list[str]) -> Optional[Fix]:
        # $PASHR,POS,mode,sats,utc,lat,N,lon,E,alt,age,cog,sog,vvel,pdop,hdop,vdop,tdop,base
        if len(c) < 10:
            return None
        mode = _i(c[2])
        qualite = 0 if mode is None or not c[5] else _ASHTECH_VERS_QUALITE.get(mode, 1)
        return Fix("PASHR,POS", qualite, coord_nmea(c[5], c[6]), coord_nmea(c[7], c[8]),
                   _f(c[9]), _i(c[3]), _f(c[15]) if len(c) > 15 else None,
                   _f(c[10]), self._precision(), c[4])

    def _trimble_ggk(self, c: list[str]) -> Optional[Fix]:
        # $PTNL,GGK,utc,date,lat,N,lon,E,qualite,sats,dop,EHTxxx,M
        if len(c) < 11:
            return None
        alt = c[11][3:] if len(c) > 11 and c[11].startswith("EHT") else ""
        return Fix("PTNL,GGK", _TRIMBLE_VERS_QUALITE.get(_i(c[8]) or 0, 1),
                   coord_nmea(c[4], c[5]), coord_nmea(c[6], c[7]), _f(alt),
                   _i(c[9]), _f(c[10]), None, self._precision(), c[2])

    def _enregistrer(self, fix: Optional[Fix]) -> Optional[Fix]:
        if fix is None:
            return None
        if fix.latitude is None or fix.longitude is None:
            fix.qualite = 0
        self.dernier_fix = fix
        if fix.qualite in RANG_QUALITE[1:] and (self.meilleur_fix is None or
                RANG_QUALITE.index(fix.qualite) >= RANG_QUALITE.index(self.meilleur_fix.qualite)):
            self.meilleur_fix = fix
        return fix


# --------------------------------------------------------------------------
# Transports
# --------------------------------------------------------------------------

class Transport:
    description = "?"
    nom_appareil: Optional[str] = None

    async def ouvrir(self) -> None: ...
    async def lire(self, delai: float = 1.0) -> Optional[bytes]: ...
    async def ecrire(self, donnees: bytes) -> None:
        raise NotImplementedError("ecriture non supportee par ce transport")
    async def fermer(self) -> None: ...


class TransportSerie(Transport):
    BAUDS = [115200, 9600, 38400, 57600, 19200, 230400, 4800]

    def __init__(self, port: str, baud: str) -> None:
        self.port, self.baud, self._s = port, baud, None

    async def ouvrir(self) -> None:
        import serial  # pyserial
        bauds = self.BAUDS if self.baud == "auto" else [int(self.baud)]
        for b in bauds:
            s = serial.Serial(self.port, b, timeout=0.3)
            if len(bauds) == 1:
                self._s = s
                break
            debut, vu = time.monotonic(), b""
            while time.monotonic() - debut < 2.5:
                vu += s.read(256)
                if re.search(rb"\$[A-Z]{4,6},", vu):
                    self._s = s
                    break
            if self._s:
                break
            s.close()
        if not self._s:
            raise ConnectionError(f"aucun flux NMEA detecte sur {self.port} (bauds testes : {bauds})")
        self.description = f"serie {self.port} @ {self._s.baudrate} bauds"

    async def lire(self, delai: float = 1.0) -> Optional[bytes]:
        loop = asyncio.get_running_loop()
        self._s.timeout = delai
        d = await loop.run_in_executor(None, lambda: self._s.read(max(1, self._s.in_waiting or 1)) +
                                       self._s.read(self._s.in_waiting))
        return d or None

    async def ecrire(self, donnees: bytes) -> None:
        self._s.write(donnees)

    async def fermer(self) -> None:
        if self._s:
            self._s.close()


class TransportTcp(Transport):
    def __init__(self, hote: str, port: int) -> None:
        self.hote, self.port = hote, port
        self.description = f"tcp {hote}:{port}"

    async def ouvrir(self) -> None:
        self._r, self._w = await asyncio.wait_for(asyncio.open_connection(self.hote, self.port), 10)

    async def lire(self, delai: float = 1.0) -> Optional[bytes]:
        try:
            d = await asyncio.wait_for(self._r.read(4096), delai)
        except asyncio.TimeoutError:
            return None
        if not d:
            raise ConnectionError("connexion fermee par le recepteur")
        return d

    async def ecrire(self, donnees: bytes) -> None:
        self._w.write(donnees)
        await self._w.drain()

    async def fermer(self) -> None:
        self._w.close()


class TransportFichier(Transport):
    def __init__(self, chemin: str) -> None:
        self._f = open(chemin, "rb")
        self.description = f"fichier {chemin}"

    async def lire(self, delai: float = 1.0) -> Optional[bytes]:
        d = self._f.read(4096)
        if not d:
            raise EOFError
        return d

    async def fermer(self) -> None:
        self._f.close()


class TransportRfcommLinux(Transport):
    """Linux / BlueZ : socket RFCOMM natif (appairer au prealable avec bluetoothctl)."""

    def __init__(self, adresse: str, canal: int) -> None:
        self.adresse, self.canal = adresse, canal
        self.description = f"bluetooth RFCOMM {adresse} canal {canal}"

    async def ouvrir(self) -> None:
        self._s = socket.socket(socket.AF_BLUETOOTH, socket.SOCK_STREAM, socket.BTPROTO_RFCOMM)
        self._s.settimeout(15)
        self._s.connect((self.adresse, self.canal))

    async def lire(self, delai: float = 1.0) -> Optional[bytes]:
        loop = asyncio.get_running_loop()
        self._s.settimeout(delai)
        try:
            return await loop.run_in_executor(None, self._s.recv, 4096)
        except socket.timeout:
            return None

    async def ecrire(self, donnees: bytes) -> None:
        self._s.sendall(donnees)

    async def fermer(self) -> None:
        self._s.close()


class TransportBluetoothWindows(Transport):
    """Windows : scan + SDP + connexion SPP via WinRT, sans appairage manuel."""

    UUID_SPP = "00001101-0000-1000-8000-00805f9b34fb"

    def __init__(self, adresse: Optional[str], appareil: Optional[str], canal: Optional[int]) -> None:
        self.adresse, self.filtre_nom, self.canal = adresse, appareil, canal
        self._socket = None

    @staticmethod
    async def scanner() -> list[tuple[str, str, bool]]:
        """Renvoie [(nom, adresse, appaire)] des appareils Bluetooth classiques a portee."""
        from winrt.windows.devices.bluetooth import BluetoothDevice
        from winrt.windows.devices.enumeration import DeviceInformation
        trouves = []
        for appaire in (False, True):
            sel = BluetoothDevice.get_device_selector_from_pairing_state(appaire)
            for d in await DeviceInformation.find_all_async_aqs_filter(sel):
                m = re.search(r"-([0-9a-f]{2}(?::[0-9a-f]{2}){5})$", d.id, re.IGNORECASE)
                if m:
                    trouves.append((d.name or "?", m.group(1).upper(), appaire))
        return trouves

    async def _choisir_adresse(self) -> str:
        if self.adresse:
            return self.adresse
        appareils = await self.scanner()
        if self.filtre_nom:
            candidats = [a for a in appareils if self.filtre_nom.lower() in a[0].lower()]
        else:
            candidats = [a for a in appareils if detecter_marque(a[0])]
        if not candidats:
            liste = "\n".join(f"    {n:<28} {adr}  {'appaire' if p else 'non appaire'}"
                              for n, adr, p in appareils) or "    (aucun)"
            raise ConnectionError("aucun recepteur GNSS trouve. Appareils a portee :\n" + liste +
                                  "\n  -> preciser --appareil NOM ou --adresse XX:XX:...")
        self.nom_appareil = candidats[0][0]
        return candidats[0][1]

    async def ouvrir(self) -> None:
        from winrt.windows.devices.bluetooth import BluetoothDevice, BluetoothCacheMode
        from winrt.windows.devices.bluetooth.rfcomm import RfcommServiceId
        from winrt.windows.networking.sockets import StreamSocket
        from winrt.windows.storage.streams import DataReader, DataWriter, InputStreamOptions

        adresse = await self._choisir_adresse()
        dev = await BluetoothDevice.from_bluetooth_address_async(int(adresse.replace(":", ""), 16))
        if dev is None:
            raise ConnectionError(f"appareil {adresse} introuvable (eteint ou hors de portee ?)")
        self.nom_appareil = dev.name or self.nom_appareil
        res = await dev.get_rfcomm_services_for_id_async(RfcommServiceId.serial_port)
        services = list(res.services)
        if not services:  # cache vide : forcer une vraie requete SDP
            res = await dev.get_rfcomm_services_for_id_with_cache_mode_async(
                RfcommServiceId.serial_port, BluetoothCacheMode.UNCACHED)
            services = list(res.services)
        if not services:
            raise ConnectionError(f"{self.nom_appareil} n'expose aucun service SPP (port serie)")
        print(f"  {len(services)} port(s) SPP sur {self.nom_appareil} ({adresse})")

        ordre = [services[self.canal]] if self.canal is not None else services
        erreurs = []
        for i, svc in enumerate(ordre):
            sock = StreamSocket()
            try:
                await asyncio.wait_for(sock.connect_async(svc.connection_host_name,
                                                          svc.connection_service_name), 20)
            except Exception as e:  # noqa: BLE001 - on essaie le port suivant
                erreurs.append(f"SPP#{i}: {e}")
                sock.close()
                continue
            lecteur = DataReader(sock.input_stream)
            lecteur.input_stream_options = InputStreamOptions.PARTIAL
            self._socket, self._lecteur = sock, lecteur
            self._ecrivain = DataWriter(sock.output_stream)
            self._en_attente = None
            # Garder le premier port qui emet des donnees dans les 4 s.
            premier = None
            fin = time.monotonic() + 4
            while time.monotonic() < fin and not premier:
                premier = await self.lire(1.0)
            if premier or len(ordre) == 1:
                self._premier = premier
                self.description = f"bluetooth SPP#{i} {self.nom_appareil} ({adresse})"
                return
            erreurs.append(f"SPP#{i}: connecte mais muet")
            sock.close()
        raise ConnectionError("connexion SPP impossible : " + " | ".join(erreurs))

    async def lire(self, delai: float = 1.0) -> Optional[bytes]:
        if getattr(self, "_premier", None):
            d, self._premier = self._premier, None
            return d
        # load_async n'est pas annulable proprement : on garde la tache en cours.
        if self._en_attente is None:
            self._en_attente = asyncio.ensure_future(self._lecteur.load_async(4096))
        done, _ = await asyncio.wait({self._en_attente}, timeout=delai)
        if not done:
            return None
        n = self._en_attente.result()
        self._en_attente = None
        if n == 0:
            raise ConnectionError("connexion fermee par le recepteur")
        tampon = bytearray(n)
        self._lecteur.read_bytes(tampon)
        return bytes(tampon)

    async def ecrire(self, donnees: bytes) -> None:
        self._ecrivain.write_bytes(donnees)
        await self._ecrivain.store_async()

    async def fermer(self) -> None:
        if self._socket:
            self._socket.close()


# --------------------------------------------------------------------------
# Programme
# --------------------------------------------------------------------------

def formater_fix(f: Fix) -> str:
    pos = (f"{f.latitude:.8f}, {f.longitude:.8f}" if f.latitude is not None else "-- sans position --")
    morceaux = [f"[{f.source:<9}]", f"{FIX_LIBELLES.get(f.qualite, f.qualite):<20}", pos]
    if f.altitude is not None:
        morceaux.append(f"h={f.altitude:.2f}m")
    if f.satellites is not None:
        morceaux.append(f"sats={f.satellites}")
    if f.hdop is not None:
        morceaux.append(f"hdop={f.hdop}")
    if f.precision_h_m is not None:
        morceaux.append(f"prec={f.precision_h_m}m")
    if f.age_correction is not None:
        morceaux.append(f"age={f.age_correction}s")
    return "  ".join(morceaux)


async def interroger_recepteur(t: Transport, a: AnalyseurGnss, marque: Optional[str],
                               activer: bool) -> None:
    """Requetes d'identification (lecture seule) + activation NMEA optionnelle."""
    if marque != "Spectra / Ashtech":
        if activer:
            print(f"  ! --activer-nmea : pas de commande connue pour '{marque}'. "
                  "Activer GGA/GST sur le port Bluetooth via le logiciel du constructeur.")
        return
    for q in ("PASHQ,RID", "PASHQ,PRT"):
        await t.ecrire(avec_checksum(q))
        await asyncio.sleep(0.4)
    fin = time.monotonic() + 2
    while time.monotonic() < fin:
        d = await t.lire(0.5)
        if d:
            a.alimenter(d)
    if a.stats.identification:
        print(f"  Recepteur : {a.stats.identification}")
    if activer:
        port = a.stats.port_recepteur or "C"
        for cmd in COMMANDES_ACTIVATION[marque]:
            await t.ecrire(avec_checksum(cmd.format(port=port)))
            await asyncio.sleep(0.3)
        print(f"  Commandes NMEA envoyees sur le port {port} (GGA, GST, RMC a 1 Hz).")


def construire_transport(args) -> Transport:
    if args.transport == "serie":
        return TransportSerie(args.port, args.baud)
    if args.transport == "tcp":
        return TransportTcp(args.hote, args.port_tcp)
    if args.transport == "fichier":
        return TransportFichier(args.chemin)
    if sys.platform == "win32":
        return TransportBluetoothWindows(args.adresse, args.appareil, args.canal)
    if not args.adresse:
        sys.exit("Sous Linux, --adresse est requis (appairer avec bluetoothctl).")
    return TransportRfcommLinux(args.adresse, args.canal if args.canal is not None else 1)


async def executer(args) -> int:
    if args.transport == "bt" and args.scan:
        if sys.platform != "win32":
            sys.exit("--scan : utiliser 'bluetoothctl scan on' sous Linux.")
        for nom, adr, appaire in await TransportBluetoothWindows.scanner():
            marque = detecter_marque(nom) or ""
            print(f"  {nom:<28} {adr}  {'appaire    ' if appaire else 'non appaire'}  {marque}")
        return 0

    t = construire_transport(args)
    a = AnalyseurGnss()
    print("Connexion...")
    debut = time.monotonic()
    try:
        await t.ouvrir()
    except Exception as e:  # noqa: BLE001
        print(f"ECHEC connexion : {e}")
        return 2
    print(f"  Connecte : {t.description} en {time.monotonic() - debut:.1f}s")
    marque = detecter_marque(t.nom_appareil)
    if marque:
        print(f"  Marque presumee : {marque}")

    try:
        if args.transport != "fichier":
            try:
                await interroger_recepteur(t, a, marque, args.activer_nmea)
            except NotImplementedError:
                pass
        print(f"\nEcoute pendant {args.duree}s (Ctrl+C pour arreter)...\n")
        fin = time.monotonic() + args.duree
        dernier_affichage = 0.0
        while time.monotonic() < fin:
            try:
                d = await t.lire(1.0)
            except EOFError:
                break
            if not d:
                continue
            for ligne, fix in a.alimenter(d):
                if args.brut:
                    print(f"  > {ligne}")
                if fix and time.monotonic() - dernier_affichage >= 1:
                    print("  " + formater_fix(fix))
                    dernier_affichage = time.monotonic()
    except KeyboardInterrupt:
        pass
    except ConnectionError as e:
        print(f"  Connexion perdue : {e}")
    finally:
        await t.fermer()

    return rapport(a, t, marque, args)


def rapport(a: AnalyseurGnss, t: Transport, marque: Optional[str], args) -> int:
    s = a.stats
    print("\n" + "=" * 70 + "\nRAPPORT\n" + "=" * 70)
    print(f"Transport          : {t.description}")
    print(f"Marque presumee    : {marque or 'inconnue'}")
    if s.identification:
        print(f"Identification     : {s.identification}")
    print(f"Octets recus       : {s.octets}")
    print(f"Trames NMEA        : {s.lignes}  (checksum ok {s.checksums_ok}, ko {s.checksums_ko})")
    if s.types:
        print("Types de trames    : " + ", ".join(f"{k}={v}" for k, v in s.types.most_common()))
    if s.binaires:
        print("Flux binaires      : " + ", ".join(f"{k}~{v}" for k, v in s.binaires.most_common()))
    if s.satellites_visibles is not None:
        print(f"Satellites visibles: {s.satellites_visibles} (GSV)")
    if a.meilleur_fix:
        print(f"Meilleur fix       : {formater_fix(a.meilleur_fix)}")
    elif a.dernier_fix:
        print(f"Dernier etat       : {formater_fix(a.dernier_fix)}")

    porteuses = {"GGA", "GNS", "RMC", "PASHR,POS", "PTNL,GGK"} & set(s.types)
    print()
    if a.meilleur_fix:
        code, verdict = 0, f"OK : position recue ({FIX_LIBELLES[a.meilleur_fix.qualite]})."
    elif porteuses:
        code, verdict = 1, ("RECEPTEUR VIVANT, PAS DE POSITION : le flux arrive et se decode, "
                            "mais aucun fix (antenne a l'interieur ou initialisation en cours). "
                            "Sortir le recepteur a ciel ouvert.")
    elif s.lignes:
        code, verdict = 1, ("FLUX NMEA RECU MAIS AUCUNE TRAME DE POSITION (" +
                            ", ".join(sorted(s.types)) + "). Activer GGA sur le port utilise"
                            + (" (--activer-nmea)." if marque in COMMANDES_ACTIVATION else "."))
    elif s.binaires:
        code, verdict = 2, "FLUX BINAIRE UNIQUEMENT : configurer une sortie NMEA sur ce port."
    else:
        code, verdict = 2, "AUCUNE DONNEE : verifier que le recepteur est allume et le bon port/canal."
    print("VERDICT : " + verdict)

    if "GGA" not in s.types and "GNS" not in s.types and porteuses:
        print("NOTE    : ce recepteur n'emet pas de GGA. Une application qui ne lit que "
              "GGA/RMC ne verra jamais de position : il faut parser "
              + ", ".join(sorted(porteuses - {'RMC'})) + " (fait par AnalyseurNmeaGnss.kt) ou activer GGA.")

    if args.json:
        with open(args.json, "w", encoding="utf-8") as f:
            json.dump({
                "transport": t.description, "marque": marque, "verdict": verdict, "code": code,
                "statistiques": {**asdict(s), "types": dict(s.types), "binaires": dict(s.binaires)},
                "meilleur_fix": asdict(a.meilleur_fix) if a.meilleur_fix else None,
                "dernier_fix": asdict(a.dernier_fix) if a.dernier_fix else None,
            }, f, ensure_ascii=False, indent=2)
        print(f"Rapport JSON : {args.json}")
    return code


def main() -> None:
    p = argparse.ArgumentParser(description="Test de connexion GNSS/RTK generique (toutes marques).",
                                formatter_class=argparse.RawDescriptionHelpFormatter,
                                epilog=__doc__.split("Exemples :")[1].split("Dependances")[0])
    sp = p.add_subparsers(dest="transport", required=True)

    bt = sp.add_parser("bt", help="Bluetooth classique SPP")
    bt.add_argument("--scan", action="store_true", help="lister les appareils a portee et quitter")
    bt.add_argument("--appareil", help="filtre sur le nom Bluetooth (ex. SP60, i73, R10)")
    bt.add_argument("--adresse", help="adresse MAC (ex. 68:0A:E2:52:61:5D)")
    bt.add_argument("--canal", type=int, help="Windows : index du port SPP (0,1,..). Linux : canal RFCOMM")

    se = sp.add_parser("serie", help="port serie / COM")
    se.add_argument("--port", required=True, help="COM5, /dev/ttyUSB0, /dev/rfcomm0 ...")
    se.add_argument("--baud", default="auto", help="vitesse ou 'auto' (defaut)")

    tc = sp.add_parser("tcp", help="flux TCP")
    tc.add_argument("--hote", required=True)
    tc.add_argument("--port-tcp", type=int, required=True)

    fi = sp.add_parser("fichier", help="rejouer un journal NMEA")
    fi.add_argument("chemin")

    for sous in (bt, se, tc, fi):
        sous.add_argument("--duree", type=float, default=20, help="duree d'ecoute en secondes (defaut 20)")
        sous.add_argument("--brut", action="store_true", help="afficher chaque trame recue")
        sous.add_argument("--json", help="ecrire le rapport dans ce fichier JSON")
        sous.add_argument("--activer-nmea", action="store_true",
                          help="envoyer les commandes constructeur pour activer GGA/GST/RMC "
                               "(modifie la configuration du recepteur)")
    args = p.parse_args()
    try:
        code = asyncio.run(executer(args))
    except KeyboardInterrupt:
        code = 2
    sys.exit(code)


if __name__ == "__main__":
    main()
