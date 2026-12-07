export interface VerificationMetaTag {
  name: string;
  content: string;
}

export interface CustomVerificationCodes {
  google?: string;
  bing?: string;
  other?: string;
}

export const KNOWN_VERIFICATION_META_NAMES = new Set([
  "google-site-verification",
  "msvalidate.01",
  "bing-site-verification",
  "yandex-verification",
  "p:domain_verify",
  "baidu-site-verification",
  "facebook-domain-verification",
  "norton-safeweb-site-verification",
  "naver-site-verification",
  "ahrefs-site-verification",
  "semrush-domain-verification",
  "globalsign-domain-verification",
  "zoho-verification",
]);

function unquoteVerificationValue(val: string): string {
  const trimmed = val.trim();
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    return trimmed.slice(1, -1).trim();
  }
  return trimmed;
}

export function extractMetaTagsFromHtml(html: string): VerificationMetaTag[] {
  const results: VerificationMetaTag[] = [];
  if (!html || typeof html !== "string") return results;

  const metaRegex = /<\s*meta\b([^>]*?)>/gi;
  let match: RegExpExecArray | null;
  while ((match = metaRegex.exec(html)) !== null) {
    const attrs = match[1] || "";
    const nameMatch = /\bname\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i.exec(attrs);
    const contentMatch = /\bcontent\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i.exec(attrs);
    const name = (nameMatch?.[1] ?? nameMatch?.[2] ?? nameMatch?.[3] ?? "").trim();
    const content = (contentMatch?.[1] ?? contentMatch?.[2] ?? contentMatch?.[3] ?? "").trim();
    if (name && content && /^[a-zA-Z0-9._:-]+$/.test(name)) {
      results.push({ name, content });
    }
  }
  return results;
}

export function parseSingleVerificationValue(
  raw: string | undefined,
  defaultMetaName: string,
  knownAliases: string[] = []
): VerificationMetaTag | null {
  if (!raw || typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;

  if (/<\s*meta\b/i.test(trimmed)) {
    const parsedTags = extractMetaTagsFromHtml(trimmed);
    if (parsedTags.length > 0) {
      return {
        name: parsedTags[0].name || defaultMetaName,
        content: parsedTags[0].content,
      };
    }
    return null;
  }

  const eqIdx = trimmed.indexOf("=");
  if (eqIdx > 0) {
    const key = trimmed.slice(0, eqIdx).trim();
    const val = unquoteVerificationValue(trimmed.slice(eqIdx + 1));
    if (val) {
      const lowerKey = key.toLowerCase();
      if (lowerKey === defaultMetaName.toLowerCase() || knownAliases.includes(lowerKey)) {
        return { name: defaultMetaName, content: val };
      }
      if (/^[a-zA-Z0-9._:-]+$/.test(key)) {
        return { name: key, content: val };
      }
    }
  }

  return {
    name: defaultMetaName,
    content: unquoteVerificationValue(trimmed),
  };
}

export function parseOtherVerificationEntries(raw?: string): VerificationMetaTag[] {
  if (!raw || typeof raw !== "string" || !raw.trim()) return [];
  const results: VerificationMetaTag[] = [];
  const cleaned = raw.replace(/<!--[\s\S]*?-->/g, "");
  const lines = cleaned.split(/\r?\n/);

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;

    if (/<\s*meta\b/i.test(line)) {
      results.push(...extractMetaTagsFromHtml(line));
      continue;
    }

    const eqIdx = line.indexOf("=");
    if (eqIdx > 0) {
      const name = line.slice(0, eqIdx).trim();
      const content = unquoteVerificationValue(line.slice(eqIdx + 1));
      if (name && content && /^[a-zA-Z0-9._:-]+$/.test(name)) {
        results.push({ name, content });
      }
    }
  }

  return results;
}

export function resolveWebmasterVerificationTags(
  customCode?: {
    enabled?: boolean;
    head_code?: string;
    verification_codes?: CustomVerificationCodes;
  } | null,
  globalSettings?: {
    verification_codes?: CustomVerificationCodes;
  } | null
): VerificationMetaTag[] {
  const source =
    customCode?.verification_codes !== undefined
      ? customCode.verification_codes
      : globalSettings?.verification_codes;

  const tags: VerificationMetaTag[] = [];
  const seen = new Set<string>();

  const pushUnique = (tag: VerificationMetaTag | null | undefined) => {
    if (!tag || !tag.name || !tag.content) return;
    const normName = tag.name.trim().toLowerCase();
    const content = tag.content.trim();
    if (!normName || !content || seen.has(normName)) return;
    seen.add(normName);
    tags.push({ name: tag.name.trim(), content });
  };

  if (source && typeof source === "object") {
    pushUnique(
      parseSingleVerificationValue(source.google, "google-site-verification", ["google"])
    );
    pushUnique(
      parseSingleVerificationValue(source.bing, "msvalidate.01", ["bing", "bing-site-verification"])
    );
    for (const entry of parseOtherVerificationEntries(source.other)) {
      pushUnique(entry);
    }
  }

  if (customCode?.enabled !== false && customCode?.head_code) {
    for (const meta of extractMetaTagsFromHtml(customCode.head_code)) {
      if (KNOWN_VERIFICATION_META_NAMES.has(meta.name.toLowerCase())) {
        pushUnique(meta);
      }
    }
  }

  return tags;
}
