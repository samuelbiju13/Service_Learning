// story: e02s05
jest.mock('expo-file-system/legacy', () => ({
  documentDirectory: 'file:///documents/',
  readAsStringAsync: jest.fn(),
  writeAsStringAsync: jest.fn(),
}));

declare const require: <T>(id: string) => T;
let presetsStore: typeof import('../presets-store');
let FileSystem: typeof import('expo-file-system/legacy');

beforeAll(() => {
  presetsStore = require<typeof import('../presets-store')>('../presets-store');
  FileSystem = require<typeof import('expo-file-system/legacy')>('expo-file-system/legacy');
});

const configuration = {
  templateId: 'alphabet' as const,
  letters: 'ABC',
  pairs: '',
  comparisons: '',
  fontSize: 32,
  versions: 3,
};

function mockStoredPresets(presets: unknown[]): void {
  (FileSystem.readAsStringAsync as jest.Mock).mockResolvedValue(
    JSON.stringify({ version: 1, presets }),
  );
}

beforeEach(() => {
  jest.clearAllMocks();
  (FileSystem.readAsStringAsync as jest.Mock).mockRejectedValue(new Error('missing file'));
  (FileSystem.writeAsStringAsync as jest.Mock).mockResolvedValue(undefined);
});

describe('presets-store', () => {
  it('round-trips a complete configuration through the versioned document', async () => {
    await presetsStore.savePreset('Grade 1 letters', configuration);

    expect(FileSystem.writeAsStringAsync).toHaveBeenCalledWith(
      'file:///documents/worksheet-presets.json',
      JSON.stringify({ version: 1, presets: [{ name: 'Grade 1 letters', configuration }] }),
    );

    mockStoredPresets([{ name: 'Grade 1 letters', configuration }]);
    await expect(presetsStore.loadPreset('Grade 1 letters')).resolves.toEqual({
      name: 'Grade 1 letters',
      configuration,
    });
  });

  it('returns an empty list when the storage file is missing or corrupt', async () => {
    await expect(presetsStore.listPresets()).resolves.toEqual([]);

    (FileSystem.readAsStringAsync as jest.Mock).mockResolvedValue('{not-json');
    await expect(presetsStore.listPresets()).resolves.toEqual([]);
  });

  it('returns an empty list for an unsupported document version', async () => {
    (FileSystem.readAsStringAsync as jest.Mock).mockResolvedValue(
      JSON.stringify({ version: 2, presets: [] }),
    );

    await expect(presetsStore.listPresets()).resolves.toEqual([]);
  });

  it('returns an empty list when a stored preset has the wrong shape', async () => {
    mockStoredPresets([{ name: 'Broken preset', configuration: { templateId: 'alphabet' } }]);

    await expect(presetsStore.listPresets()).resolves.toEqual([]);
  });

  it('overwrites a preset when saving an existing name', async () => {
    mockStoredPresets([{ name: 'Letters', configuration }]);
    const updated = { ...configuration, letters: 'XYZ', versions: 5 };

    await presetsStore.savePreset(' Letters ', updated);

    expect(FileSystem.writeAsStringAsync).toHaveBeenCalledWith(
      'file:///documents/worksheet-presets.json',
      JSON.stringify({ version: 1, presets: [{ name: 'Letters', configuration: updated }] }),
    );
  });

  it('deletes an existing preset and reports whether anything was removed', async () => {
    mockStoredPresets([{ name: 'Letters', configuration }]);

    await expect(presetsStore.deletePreset('Letters')).resolves.toBe(true);
    expect(FileSystem.writeAsStringAsync).toHaveBeenCalledWith(
      'file:///documents/worksheet-presets.json',
      JSON.stringify({ version: 1, presets: [] }),
    );
  });

  it('does not rewrite storage when deleting a missing preset', async () => {
    await expect(presetsStore.deletePreset('Missing')).resolves.toBe(false);
    expect(FileSystem.writeAsStringAsync).not.toHaveBeenCalled();
  });

  it('rejects blank preset names', async () => {
    await expect(presetsStore.savePreset('   ', configuration)).rejects.toThrow(
      'Preset name must contain at least one non-space character',
    );
  });
});
