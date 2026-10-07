export function buildRuleKey(stageCode: string, qtyKey: string): string {
  return `${stageCode}#${qtyKey}`;
}

export function buildLegacyLineKey(stageCode: string, description: string): string {
  return `${stageCode}:${description}`;
}

export function lineDeletionKeys(
  stageCode: string,
  line: { ruleKey?: string | null; description: string },
): string[] {
  const keys = [buildLegacyLineKey(stageCode, line.description)];
  if (line.ruleKey) keys.unshift(line.ruleKey);
  return keys;
}

export function isLineDeleted(
  deletedKeys: readonly string[],
  candidateKeys: readonly string[],
): boolean {
  return candidateKeys.some((key) => deletedKeys.includes(key));
}
