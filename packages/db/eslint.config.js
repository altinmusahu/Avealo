import base from "@route66/config/eslint";

export default [...base, { files: ["prisma/seed.ts"], rules: { "no-console": "off" } }];
