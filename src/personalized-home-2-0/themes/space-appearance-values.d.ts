export function readSpaceAppearance(storage: Pick<Storage, 'getItem'>, spaceId: string, systemDark?: boolean): 'light' | 'dark';
export function saveColorAppearance(storage: Pick<Storage, 'setItem'>, spaceId: string, mode: 'light' | 'dark' | 'system'): void;
