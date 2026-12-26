// story: e02s05
import * as FileSystem from 'expo-file-system/legacy';

export type PresetTemplateId = 'alphabet' | 'match' | 'bigger';

export interface PresetConfiguration {
  templateId: PresetTemplateId;
  letters: string;
  pairs: string;
  comparisons: string;
  fontSize: number;
  versions: number;
}

export interface WorksheetPreset {
  name: string;
  configuration: PresetConfiguration;
}

interface PresetDocument {
  version: 1;
  presets: WorksheetPreset[];
}

const STORAGE_FILE_NAME = 'worksheet-presets.json';
const DOCUMENT_VERSION = 1 as const;

function storageUri(): string {
  if (!FileSystem.documentDirectory) {
    throw new Error('Cannot store presets: the document directory is unavailable.');
  }
  return `${FileSystem.documentDirectory}${STORAGE_FILE_NAME}`;
}

function emptyDocument(): PresetDocument {
  return { version: DOCUMENT_VERSION, presets: [] };
}

function isPresetDocument(value: unknown): value is PresetDocument {
  if (!value || typeof value !== 'object') return false;
  const document = value as Partial<PresetDocument>;
  return document.version === DOCUMENT_VERSION && Array.isArray(document.presets) && document.presets.every(isWorksheetPreset);
}

function isWorksheetPreset(value: unknown): value is WorksheetPreset {
  if (!value || typeof value !== 'object') return false;
  const preset = value as Partial<WorksheetPreset>;
  return typeof preset.name === 'string' && isPresetConfiguration(preset.configuration);
}

function isPresetConfiguration(value: unknown): value is PresetConfiguration {
  if (!value || typeof value !== 'object') return false;
  const configuration = value as Partial<PresetConfiguration>;
  return (
    (configuration.templateId === 'alphabet' ||
      configuration.templateId === 'match' ||
      configuration.templateId === 'bigger') &&
    typeof configuration.letters === 'string' &&
    typeof configuration.pairs === 'string' &&
    typeof configuration.comparisons === 'string' &&
    typeof configuration.fontSize === 'number' &&
    typeof configuration.versions === 'number'
  );
}

async function readDocument(): Promise<PresetDocument> {
  try {
    const contents = await FileSystem.readAsStringAsync(storageUri());
    const parsed: unknown = JSON.parse(contents);
    return isPresetDocument(parsed) ? parsed : emptyDocument();
  } catch {
    return emptyDocument();
  }
}

async function writeDocument(document: PresetDocument): Promise<void> {
  await FileSystem.writeAsStringAsync(storageUri(), JSON.stringify(document));
}

function normalizeName(name: string): string {
  const normalized = name.trim();
  if (!normalized) throw new Error('Preset name must contain at least one non-space character.');
  return normalized;
}

export async function savePreset(name: string, configuration: PresetConfiguration): Promise<void> {
  const presetName = normalizeName(name);
  const document = await readDocument();
  const preset = { name: presetName, configuration };
  const presets = document.presets.filter((item) => item.name !== presetName);
  await writeDocument({ ...document, presets: [...presets, preset] });
}

export async function listPresets(): Promise<WorksheetPreset[]> {
  return (await readDocument()).presets;
}

export async function loadPreset(name: string): Promise<WorksheetPreset | null> {
  const presetName = normalizeName(name);
  return (await readDocument()).presets.find((item) => item.name === presetName) ?? null;
}

export async function deletePreset(name: string): Promise<boolean> {
  const presetName = normalizeName(name);
  const document = await readDocument();
  const presets = document.presets.filter((item) => item.name !== presetName);
  if (presets.length === document.presets.length) return false;
  await writeDocument({ ...document, presets });
  return true;
}
