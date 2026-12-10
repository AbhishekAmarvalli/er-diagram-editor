let seq = 0;

const random = () => Math.random().toString(36).slice(2, 7);

export const newId = (prefix: string) => `${prefix}-${random()}${(++seq).toString(36)}`;

export const newNodeId = () => newId('node');
