import reglesNext from "eslint-config-next/core-web-vitals";
import reglesTypeScript from "eslint-config-next/typescript";

const configuration = [...reglesNext, ...reglesTypeScript];

export default configuration;
