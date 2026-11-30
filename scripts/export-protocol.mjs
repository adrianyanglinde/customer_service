import { mkdirSync, writeFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { createHash } from "node:crypto";
import { z } from "zod";
import { catalog, definitions, generationSchema } from "../shared/catalog.js";
import { protocolRules } from "../shared/protocolRules.js";
import { promptRules } from "../shared/promptRules.js";

const destination = resolve(
  dirname(fileURLToPath(import.meta.url)),
  "../protocol",
);
mkdirSync(destination, { recursive: true });
const components = Object.fromEntries(
  Object.entries(definitions).map(([name, definition]) => [
    name,
    {
      description: definition.description,
      props: z.toJSONSchema(definition.props),
      acceptsChildren: !!definition.slots?.includes("default"),
    },
  ]),
);
const files = {};
function emit(name, value) {
  const content =
    typeof value === "string" ? value : JSON.stringify(value, null, 2) + "\n";
  writeFileSync(resolve(destination, name), content);
  files[name] = createHash("sha256").update(content).digest("hex");
}
emit("components.json", components);
emit("rules.json", protocolRules);
for (const [scene, policy] of Object.entries(protocolRules.scenes)) {
  const schema = z.toJSONSchema(generationSchema);
  schema.$id = `urn:service-studio:ui:2:${scene}`;
  schema.properties.spec.properties.elements.maxProperties =
    protocolRules.maxNodes;
  schema.properties.spec.properties.elements.additionalProperties = {
    oneOf: policy.components.map((type) => {
      const props = structuredClone(components[type].props);
      delete props.$schema;
      if (props.properties.dataset)
        props.properties.dataset.enum = props.properties.dataset.enum.filter(
          (id) => policy.datasets.includes(id),
        );
      return {
        type: "object",
        additionalProperties: false,
        required: ["type", "props"],
        properties: {
          type: { const: type },
          props,
          children: {
            type: "array",
            items: { type: "string" },
            ...(protocolRules.containers.includes(type) ? {} : { maxItems: 0 }),
          },
        },
      };
    }),
  };
  emit(`${scene}.schema.json`, schema);
  emit(
    `${scene}.prompt.txt`,
    catalog.prompt({
      system: scene,
      customRules: [...promptRules, `当前场景：${scene}`],
    }),
  );
}
emit("manifest.json", {
  protocol: "service-studio-ui",
  version: "2.1.0",
  schemaDialect: "https://json-schema.org/draft/2020-12/schema",
  files,
});
console.log(`UI protocol exported to ${destination}`);
