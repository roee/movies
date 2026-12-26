// Builds the site and uploads it to Cloudflare Pages, which only takes the files it doesn't have yet. Needs
// `npx wrangler@3 login` once, and PAGES_PROJECT in .env.local. This makes your ratings and the posters public.
import { execFileSync } from "node:child_process";
import { setting } from "./lib.mjs";

const project = setting("PAGES_PROJECT");
if (!project) throw new Error("Set PAGES_PROJECT in .env.local first");
const go = (cmd, ...args) => execFileSync(cmd, args, { stdio: "inherit", cwd: new URL("..", import.meta.url) });
go("npm", "run", "-s", "build");
go("npx", "--yes", "wrangler@3", "pages", "deploy", "dist", "--project-name", project, "--branch", "main", "--commit-dirty=true");
if (setting("SITE_URL")) go("npm", "run", "-s", "check", "--", "--live");
