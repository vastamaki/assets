import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { $ } from "bun";
import { componentName } from "../src/doc";
import { categories } from "../src/react/catalog";

const root = new URL("..", import.meta.url).pathname;
const react = `${root}src/react`;

function fail(message: string): never {
  console.error(message);
  process.exit(1);
}

const { values, positionals } = parseArgs({
  args: Bun.argv.slice(2),
  options: { category: { type: "string" }, name: { type: "string" }, about: { type: "string" } },
  allowPositionals: true,
});

const category = values.category ?? "";
if (!(categories as readonly string[]).includes(category)) fail(`Pass --category, one of: ${categories.join(", ")}`);

const source = positionals[0] ? readFileSync(positionals[0], "utf8") : await Bun.stdin.text();
const drawn = source.match(/export function (\w+)\(/)?.[1];
const [importLine, importList] = source.match(/^import \{([^}]*)\} from "@vastamaki\/assets\/react";\n/m) ?? [];
if (!drawn || !importLine || !importList) fail("That is not a component copied from the editor.");

const name = values.name ?? drawn.replace(/^My(?=[A-Z])/, "").replace(/([a-z0-9])([A-Z])/g, "$1 $2");
const component = componentName(name);
const id = name
  .toLowerCase()
  .replace(/[^a-z0-9]+/g, "-")
  .replace(/^-|-$/g, "");
const label = name.charAt(0).toUpperCase() + name.slice(1).toLowerCase();

const catalogPath = `${react}/catalog.tsx`;
const catalog = readFileSync(catalogPath, "utf8");
const file = `${react}/drawn/${id}.tsx`;
if (existsSync(file) || catalog.includes(`id: "${id}"`) || catalog.includes(`component: "${component}"`))
  fail(`The kit already has a piece called ${id}. Pass another --name.`);

const homes = new Map<string, string>();
for (const entry of readdirSync(react, { withFileTypes: true, recursive: true })) {
  if (!entry.name.endsWith(".tsx") || entry.name === "catalog.tsx") continue;
  const path = `${entry.parentPath}/${entry.name}`;
  const from = `..${path.slice(react.length, -".tsx".length)}`;
  for (const [, exported] of readFileSync(path, "utf8").matchAll(/^export (?:function|const|interface|type) (\w+)/gm))
    if (exported) homes.set(exported, from);
}
const byHome = new Map<string, string[]>();
const wanted = importList
  .split(",")
  .map((one) => one.trim())
  .filter(Boolean);
for (const item of wanted) {
  const home = homes.get(item.replace(/^type /, ""));
  if (!home) fail(`${item} is not a piece of the kit.`);
  byHome.set(home, [...(byHome.get(home) ?? []), item]);
}
const imports = [...byHome].map(([home, items]) => `import { ${items.join(", ")} } from "${home}";\n`).join("");

mkdirSync(`${react}/drawn`, { recursive: true });
writeFileSync(file, source.replace(importLine, imports).replace(`function ${drawn}(`, `function ${component}(`));

const indexPath = `${react}/index.ts`;
writeFileSync(indexPath, `${readFileSync(indexPath, "utf8")}export * from "./drawn/${id}";\n`);

const entry = `  {
    id: ${JSON.stringify(id)},
    name: ${JSON.stringify(label)},
    category: ${JSON.stringify(category)},
    about: ${JSON.stringify(values.about ?? "")},
    component: ${JSON.stringify(component)},
    element: <${component} />,
  },
`;
const end = catalog.lastIndexOf("];");
writeFileSync(
  catalogPath,
  `import { ${component} } from "./drawn/${id}";\n${catalog.slice(0, end)}${entry}${catalog.slice(end)}`,
);

await $`bunx biome check --write src/react`.cwd(root).quiet();
await $`bun run generate`.cwd(root);
console.log(`Added ${component} as ${id}: src/react/drawn/${id}.tsx, svg/${id}.svg`);
