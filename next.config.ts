import type { NextConfig } from "next";

const config: NextConfig = {
  // Both spellings of this machine, or the page opens without its JavaScript.
  allowedDevOrigins: ["127.0.0.1", "localhost"],
  devIndicators: false,
  // AGENTS.md is written by hand here.
  agentRules: false,
  experimental: { agentUpgrade: false },
};

export default config;
