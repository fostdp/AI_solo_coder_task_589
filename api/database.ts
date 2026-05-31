import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DATA_DIR = path.join(__dirname, '..', 'data');
const DB_FILE = path.join(DATA_DIR, 'records.json');

interface SStateDistribution {
  S0: number;
  S1: number;
  S2: number;
  S3: number;
  S4: number;
}

interface TimeSeriesPoint {
  time: number;
  value: number;
}

interface SStateTimeSeries {
  S0: TimeSeriesPoint[];
  S1: TimeSeriesPoint[];
  S2: TimeSeriesPoint[];
  S3: TimeSeriesPoint[];
  S4: TimeSeriesPoint[];
}

interface ProtonReleaseTimeSeries {
  time: number;
  lumenConcentration: number;
  gradient: number;
  pmf: number;
  protonsReleased: number;
}

interface CycleRecord {
  id?: number;
  timestamp: number;
  duration: number;
  lightIntensity: number;
  protonGradient: number;
  cyclesCompleted: number;
  totalOxygen: number;
  finalScore: number;
  efficiency: number;
  sStateDistribution: SStateDistribution;
  avgProductInhibition: number;
  sStateTimeSeries?: SStateTimeSeries;
  protonTimeSeries?: ProtonReleaseTimeSeries[];
}

let records: CycleRecord[] = [];
let nextId = 1;

function initDatabase() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }

  if (fs.existsSync(DB_FILE)) {
    try {
      const data = fs.readFileSync(DB_FILE, 'utf-8');
      records = JSON.parse(data);
      if (records.length > 0) {
        nextId = Math.max(...records.map(r => r.id || 0)) + 1;
      }
    } catch (error) {
      console.error('Error loading database:', error);
      records = [];
    }
  }
}

function saveDatabase() {
  try {
    fs.writeFileSync(DB_FILE, JSON.stringify(records, null, 2), 'utf-8');
  } catch (error) {
    console.error('Error saving database:', error);
  }
}

initDatabase();

export const db = {
  getAllRecords: (): CycleRecord[] => {
    return [...records];
  },

  getRecordById: (id: number): CycleRecord | undefined => {
    return records.find(r => r.id === id);
  },

  addRecord: (record: Omit<CycleRecord, 'id'>): number => {
    const newRecord: CycleRecord = {
      ...record,
      id: nextId++,
    };
    records.push(newRecord);
    saveDatabase();
    return newRecord.id!;
  },

  deleteRecord: (id: number): boolean => {
    const index = records.findIndex(r => r.id === id);
    if (index !== -1) {
      records.splice(index, 1);
      saveDatabase();
      return true;
    }
    return false;
  },
};
