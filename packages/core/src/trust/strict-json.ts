/**
 * Parser JSON estrito (RFC 8259) que rejeita chaves duplicadas ANTES de o objeto ser
 * montado — JSON.parse descartaria silenciosamente a primeira ocorrência.
 * Também rejeita "__proto__", profundidade e strings acima dos limites.
 */
import { LIMITS } from "./limits.ts";

export class StrictJsonError extends Error {
  readonly position: number;
  constructor(message: string, position: number) {
    super(`${message} (posição ${position})`);
    this.name = "StrictJsonError";
    this.position = position;
  }
}

export type JsonValue = null | boolean | number | string | JsonValue[] | { [k: string]: JsonValue };

export interface StrictJsonOptions {
  maxDepth?: number;
  maxStringLength?: number;
}

export function parseStrictJson(text: string, options: StrictJsonOptions = {}): JsonValue {
  const maxDepth = options.maxDepth ?? LIMITS.maxDepth;
  const maxString = options.maxStringLength ?? LIMITS.maxStringLength;
  let i = 0;

  const fail = (msg: string): never => {
    throw new StrictJsonError(msg, i);
  };
  const ws = () => {
    while (i < text.length) {
      const c = text.charCodeAt(i);
      if (c === 0x20 || c === 0x09 || c === 0x0a || c === 0x0d) i++;
      else break;
    }
  };

  const parseString = (): string => {
    if (text[i] !== '"') fail("string esperada");
    i++;
    let out = "";
    while (true) {
      if (i >= text.length) fail("string não terminada");
      const ch = text[i] as string;
      const code = ch.charCodeAt(0);
      if (ch === '"') {
        i++;
        break;
      }
      if (code < 0x20) fail("caractere de controle em string");
      if (ch === "\\") {
        const e = text[i + 1];
        i += 2;
        if (e === '"' || e === "\\" || e === "/") out += e;
        else if (e === "b") out += "\b";
        else if (e === "f") out += "\f";
        else if (e === "n") out += "\n";
        else if (e === "r") out += "\r";
        else if (e === "t") out += "\t";
        else if (e === "u") {
          const hex = text.slice(i, i + 4);
          if (!/^[0-9a-fA-F]{4}$/.test(hex)) fail("escape \\u inválido");
          out += String.fromCharCode(Number.parseInt(hex, 16));
          i += 4;
        } else fail("escape inválido");
      } else {
        out += ch;
        i++;
      }
      if (out.length > maxString) fail("string acima do limite");
    }
    return out;
  };

  const parseNumber = (): number => {
    const m = /^-?(0|[1-9]\d*)(\.\d+)?([eE][+-]?\d+)?/.exec(text.slice(i));
    if (!m) fail("número inválido");
    const raw = (m as RegExpExecArray)[0];
    i += raw.length;
    const n = Number(raw);
    if (!Number.isFinite(n)) fail("número não finito");
    return n;
  };

  const parseValue = (depth: number): JsonValue => {
    if (depth > maxDepth) fail("profundidade acima do limite");
    ws();
    const ch = text[i];
    if (ch === "{") {
      i++;
      const obj: Record<string, JsonValue> = {};
      const seen = new Set<string>();
      ws();
      if (text[i] === "}") {
        i++;
        return obj;
      }
      while (true) {
        ws();
        const key = parseString();
        if (key === "__proto__" || key === "constructor" || key === "prototype") {
          fail(`chave proibida "${key}"`);
        }
        if (seen.has(key)) fail(`chave duplicada "${key}"`);
        seen.add(key);
        ws();
        if (text[i] !== ":") fail("':' esperado");
        i++;
        obj[key] = parseValue(depth + 1);
        ws();
        if (text[i] === ",") {
          i++;
          continue;
        }
        if (text[i] === "}") {
          i++;
          return obj;
        }
        fail("',' ou '}' esperado");
      }
    }
    if (ch === "[") {
      i++;
      const arr: JsonValue[] = [];
      ws();
      if (text[i] === "]") {
        i++;
        return arr;
      }
      while (true) {
        arr.push(parseValue(depth + 1));
        ws();
        if (text[i] === ",") {
          i++;
          continue;
        }
        if (text[i] === "]") {
          i++;
          return arr;
        }
        fail("',' ou ']' esperado");
      }
    }
    if (ch === '"') return parseString();
    if (text.startsWith("true", i)) {
      i += 4;
      return true;
    }
    if (text.startsWith("false", i)) {
      i += 5;
      return false;
    }
    if (text.startsWith("null", i)) {
      i += 4;
      return null;
    }
    if (ch === "-" || (ch !== undefined && ch >= "0" && ch <= "9")) return parseNumber();
    return fail("valor JSON inválido");
  };

  if (text.charCodeAt(0) === 0xfeff) fail("BOM não permitido");
  const value = parseValue(0);
  ws();
  if (i !== text.length) fail("conteúdo após o fim do JSON");
  return value;
}
