const fs = require("node:fs");
const src = "scripts/hooks/pre-commit";
const dst = ".git/hooks/pre-commit";
if (fs.existsSync(".git")) {
	fs.copyFileSync(src, dst);
	fs.chmodSync(dst, "755");
	console.log("pre-commit hook installed");
}
