declare module '*.css';

declare module 'react-native-worklets' {
  export function scheduleOnRN(callback: (...args: never[]) => unknown, ...args: unknown[]): void;
}
