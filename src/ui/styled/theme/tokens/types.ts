import type { Token, TokenDataTypes } from '@pandacss/types';

export type TokenValues<T extends keyof TokenDataTypes> = Record<string, Token<TokenDataTypes[T]>>;
