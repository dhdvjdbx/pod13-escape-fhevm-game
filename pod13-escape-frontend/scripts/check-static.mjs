import * as fs from "fs";
import * as path from "path";

const errors = [];

function checkDirectory(dir) {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    
    if (entry.isDirectory()) {
      if (entry.name === "api" || entry.name === "_next" || entry.name === "node_modules") {
        errors.push(`❌ Found forbidden directory: ${fullPath}`);
      }
      
      if (entry.name.includes("[")) {
        const hasGenerateStaticParams = fs.existsSync(
          path.join(fullPath, "generateStaticParams.ts") ||
          path.join(fullPath, "generateStaticParams.tsx")
        );
        if (!hasGenerateStaticParams) {
          errors.push(`❌ Dynamic route ${fullPath} missing generateStaticParams`);
        }
      }
      
      checkDirectory(fullPath);
    } else if (entry.isFile()) {
      if (entry.name === "route.ts" || entry.name === "route.tsx") {
        errors.push(`❌ Found API route handler: ${fullPath}`);
      }
      
      if (entry.name.includes("getServerSideProps") || entry.name.includes("getStaticProps")) {
        errors.push(`❌ Found SSR function: ${fullPath}`);
      }
    }
  }
}

const appDir = path.join(process.cwd(), "app");
if (fs.existsSync(appDir)) {
  checkDirectory(appDir);
}

if (errors.length > 0) {
  console.error("\n🚫 Static export validation failed:\n");
  errors.forEach(err => console.error(err));
  process.exit(1);
} else {
  console.log("✅ Static export validation passed!");
}

