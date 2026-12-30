#!/usr/bin/env node
import { randomBytes, scryptSync } from "node:crypto";
import { createInterface } from "node:readline/promises";
import { stdin as input, stdout as output } from "node:process";

const modeArg = process.argv.find((arg) => arg.startsWith("--mode="));
const mode = modeArg?.slice("--mode=".length) === "inline" ? "inline" : "procedures";

function sqlString(value) {
  return `N'${value.replaceAll("'", "''")}'`;
}

async function readHidden(prompt) {
  if (!input.isTTY || !output.isTTY) throw new Error("Run this utility from an interactive terminal so the password is never echoed.");
  return await new Promise((resolve, reject) => {
    let value = "";
    const onData = (chunk) => {
      const text = String(chunk);
      for (const character of text) {
        if (character === "\u0003") {
          cleanup();
          reject(new Error("Cancelled."));
          return;
        }
        if (character === "\r" || character === "\n") {
          cleanup();
          output.write("\n");
          resolve(value);
          return;
        }
        if (character === "\u007f" || character === "\b") {
          value = value.slice(0, -1);
        } else {
          value += character;
        }
      }
    };
    const cleanup = () => {
      input.setRawMode(false);
      input.pause();
      input.off("data", onData);
    };
    output.write(prompt);
    input.setRawMode(true);
    input.resume();
    input.on("data", onData);
  });
}

async function main() {
  const rl = createInterface({ input, output });
  const email = (await rl.question("Account email: ")).trim().toLowerCase();
  rl.close();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) throw new Error("Enter a valid email address.");

  const password = await readHidden("Password (12+ characters, hidden): ");
  const confirmation = await readHidden("Repeat password (hidden): ");
  if (password.length < 12 || password.length > 128) throw new Error("Password must be between 12 and 128 characters.");
  if (password !== confirmation) throw new Error("Passwords do not match.");

  const salt = randomBytes(16);
  const hash = scryptSync(password, salt, 64, { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 });
  const emailLiteral = sqlString(email);
  const saltHex = `0x${salt.toString("hex")}`;
  const hashHex = `0x${hash.toString("hex")}`;

  console.log("\nPaste this verifier-only statement into the target SQL Server database. It contains no plaintext password.\n");
  if (mode === "procedures") {
    console.log(`DECLARE @PasswordSalt varbinary(16) = ${saltHex};`);
    console.log(`DECLARE @PasswordHash varbinary(64) = ${hashHex};`);
    console.log("EXEC dbo.AppUser_Provision");
    console.log(`    @Email = ${emailLiteral},`);
    console.log("    @PasswordSalt = @PasswordSalt,");
    console.log("    @PasswordHash = @PasswordHash;");
  } else {
    console.log(`DECLARE @Email nvarchar(254) = ${emailLiteral};`);
    console.log(`DECLARE @NormalizedEmail nvarchar(254) = LOWER(LTRIM(RTRIM(@Email)));`);
    console.log(`DECLARE @PasswordSalt varbinary(16) = ${saltHex};`);
    console.log(`DECLARE @PasswordHash varbinary(64) = ${hashHex};`);
    console.log("IF EXISTS (SELECT 1 FROM dbo.AppUser WHERE NormalizedEmail = @NormalizedEmail)");
    console.log("    UPDATE dbo.AppUser");
    console.log("    SET Email = @Email, PasswordSalt = @PasswordSalt, PasswordHash = @PasswordHash,");
    console.log("        IsActive = 1, FailedAttempts = 0, LockedUntil = NULL");
    console.log("    WHERE NormalizedEmail = @NormalizedEmail;");
    console.log("ELSE");
    console.log("    INSERT INTO dbo.AppUser (Email, NormalizedEmail, PasswordSalt, PasswordHash)");
    console.log("    VALUES (@Email, @NormalizedEmail, @PasswordSalt, @PasswordHash);");
  }
}

main().catch((error) => {
  console.error(`Provisioning failed: ${error instanceof Error ? error.message : "unknown error"}`);
  process.exitCode = 1;
});
