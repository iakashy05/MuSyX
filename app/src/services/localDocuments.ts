import { NativeModules } from 'react-native';

const native = NativeModules.MuSyXDocuments as {
  read(): Promise<{ name: string; contents: string } | null>;
  write(name: string, contents: string): Promise<boolean | null>;
} | undefined;

export const localDocuments = {
  async read() {
    if (!native) throw new Error('File selection requires the MuSyX Android build.');
    return native.read();
  },
  async write(name: string, contents: string) {
    if (!native) throw new Error('File export requires the MuSyX Android build.');
    return native.write(name, contents);
  },
};
