import type { NextConfig } from "next";

const config: NextConfig = {
  // Both spellings of this machine, or the page opens without its JavaScript.
  allowedDevOrigins: ["127.0.0.1", "localhost"],
};

export default config;
