import { readFileSync } from "node:fs";
import { defineConfig } from "vite";

// The live BABA route uses its shared SDK. Package it for standalone Vite builds.
export default defineConfig({
  plugins: [
    {
      name: "baba-sdk",
      transformIndexHtml: {
        order: "pre",
        handler(html) {
          const sdk = readFileSync(
            new URL("../_lib/baba-sdk.js", import.meta.url),
            "utf8",
          );
          return html.replace(
            '<script src="../_lib/baba-sdk.js?v=1"></script>',
            () => "<script>" + sdk.replaceAll("</script>", "<\\/script>") + "</script>",
          );
        },
      },
    },
  ],
});
