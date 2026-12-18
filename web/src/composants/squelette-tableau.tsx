export function SqueletteTableau() {
  return (
    <div className="squelette-tableau" aria-label="Chargement du tableau">
      {Array.from({ length: 6 }, (_, index) => (
        <div className="ligne-squelette" key={index}>
          <span />
          <span />
          <span />
          <span />
          <span />
        </div>
      ))}
    </div>
  );
}
