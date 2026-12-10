/** タグ表示名の同一性比較に使う正規化キー（canonical form）を返す。 */
export function tagKey(name: string): string {
  return name.toLowerCase();
}
