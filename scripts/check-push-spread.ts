import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import ts from "typescript";

const CORE = "packages/zod/src/v4/core/";

function checkFile(path: string): string[] {
  const source = ts.createSourceFile(path, readFileSync(path, "utf8"), ts.ScriptTarget.Latest, true);
  const violations: string[] = [];

  function visit(node: ts.Node) {
    if (ts.isCallExpression(node) && node.arguments.some(ts.isSpreadElement)) {
      const callee = node.expression;
      const isPush =
        (ts.isPropertyAccessExpression(callee) && callee.name.text === "push") ||
        (ts.isElementAccessExpression(callee) &&
          ts.isStringLiteralLike(callee.argumentExpression) &&
          callee.argumentExpression.text === "push");

      if (isPush) {
        const { line, character } = source.getLineAndCharacterOfPosition(node.getStart(source));
        violations.push(
          `${path}:${line + 1}:${character + 1}: Don't spread arguments into push(); append items one at a time.`
        );
      }
    }
    ts.forEachChild(node, visit);
  }

  visit(source);
  return violations;
}

const files = execFileSync("git", ["ls-files", "-z", "--", CORE], { encoding: "utf8" }).split("\0");
const violations = files.filter((path) => path.endsWith(".ts")).flatMap(checkFile);
if (violations.length) {
  console.error(violations.join("\n"));
  process.exitCode = 1;
}
