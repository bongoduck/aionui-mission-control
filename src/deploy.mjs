import path from "node:path";
import { fileURLToPath } from "node:url";
import { runPluginBootstrapCli } from "./loader/loader-cli.mjs";

const REPO_ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
runPluginBootstrapCli(path.join(REPO_ROOT, "plugin"));
