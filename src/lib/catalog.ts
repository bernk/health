// Analyte catalog: how each lab test is named on reports, which panel it
// belongs to, and which direction counts as "better".

export type Direction = 'lower' | 'higher' | 'range';

export interface Analyte {
  key: string;
  name: string;
  /** Labels as printed on lab reports. Longest match wins. */
  labels: string[];
  panel: string;
  unit?: string;
  direction: Direction;
  /** Only matched inside the urinalysis section of a report. */
  urine?: boolean;
  /** Secondary unit, e.g. mg/dL for cholesterol. */
  alt?: { unit: string; factor: number; decimals?: number };
  about?: string;
}

export interface Panel {
  key: string;
  name: string;
  /** Analyte shown big at the top of the card. */
  hero?: string;
  /** Show as a compact qualitative list instead of range bars. */
  compact?: boolean;
}

export const PANELS: Panel[] = [
  { key: 'lipids', name: 'Lipids', hero: 'ldl' },
  { key: 'glucose', name: 'Blood sugar', hero: 'a1c' },
  { key: 'kidney', name: 'Kidney', hero: 'egfr' },
  { key: 'liver', name: 'Liver', hero: 'alt' },
  { key: 'cbc', name: 'Blood count', hero: 'hemoglobin' },
  { key: 'diff', name: 'White cell differential' },
  { key: 'iron', name: 'Iron & B12', hero: 'ferritin' },
  { key: 'thyroid', name: 'Thyroid', hero: 'tsh' },
  { key: 'hormones', name: 'Hormones', hero: 'testosterone' },
  { key: 'inflammation', name: 'Inflammation', hero: 'crp' },
  { key: 'prostate', name: 'Prostate', hero: 'psa' },
  { key: 'muscle', name: 'Muscle' },
  { key: 'immunology', name: 'Immunology' },
  { key: 'urine', name: 'Urinalysis', compact: true },
  { key: 'other', name: 'Other tests' },
];

const CHOL = { unit: 'mg/dL', factor: 38.67, decimals: 0 };

export const ANALYTES: Analyte[] = [
  // Lipids
  { key: 'ldl', name: 'LDL cholesterol', labels: ['LDL Cholesterol', 'LDL Cholesterol (calculated)'], panel: 'lipids', unit: 'mmol/L', direction: 'lower', alt: CHOL,
    about: 'Low-density lipoprotein, the main driver of plaque build-up in arteries.' },
  { key: 'total_chol', name: 'Total cholesterol', labels: ['Cholesterol', 'Total Cholesterol', 'Cholesterol, Total'], panel: 'lipids', unit: 'mmol/L', direction: 'lower', alt: CHOL },
  { key: 'non_hdl', name: 'Non-HDL cholesterol', labels: ['Non HDL Cholesterol', 'Non-HDL Cholesterol'], panel: 'lipids', unit: 'mmol/L', direction: 'lower', alt: CHOL,
    about: 'Total cholesterol minus HDL. Not affected by fasting.' },
  { key: 'hdl', name: 'HDL cholesterol', labels: ['HDL Cholesterol'], panel: 'lipids', unit: 'mmol/L', direction: 'higher', alt: CHOL },
  { key: 'tg', name: 'Triglycerides', labels: ['Triglycerides'], panel: 'lipids', unit: 'mmol/L', direction: 'lower', alt: { unit: 'mg/dL', factor: 88.57, decimals: 0 } },
  { key: 'chol_hdl', name: 'Cholesterol/HDL ratio', labels: ['Chol/HDL (Risk Ratio)', 'Cholesterol/HDL Ratio'], panel: 'lipids', unit: '', direction: 'lower' },
  { key: 'apob', name: 'Apolipoprotein B', labels: ['Apolipoprotein B', 'Apo B'], panel: 'lipids', unit: 'g/L', direction: 'lower' },
  { key: 'lpa', name: 'Lipoprotein(a)', labels: ['Lipoprotein (a)', 'Lipoprotein(a)', 'Lp(a)'], panel: 'lipids', unit: 'nmol/L', direction: 'lower' },

  // Blood sugar
  { key: 'a1c', name: 'Hemoglobin A1C', labels: ['Hemoglobin A1C'], panel: 'glucose', unit: '%', direction: 'lower',
    about: 'Average blood sugar over the last ~3 months. 6.5% or above meets the diabetes criterion.' },
  { key: 'glucose', name: 'Fasting glucose', labels: ['Glucose Fasting', 'Glucose, Fasting'], panel: 'glucose', unit: 'mmol/L', direction: 'lower', alt: { unit: 'mg/dL', factor: 18.016, decimals: 0 } },
  { key: 'glucose_random', name: 'Random glucose', labels: ['Glucose Random', 'Glucose, Random'], panel: 'glucose', unit: 'mmol/L', direction: 'lower' },
  { key: 'insulin', name: 'Insulin', labels: ['Insulin', 'Insulin Fasting'], panel: 'glucose', unit: 'pmol/L', direction: 'lower' },

  // Kidney
  { key: 'egfr', name: 'eGFR', labels: ['Estimated GFR', 'eGFR'], panel: 'kidney', unit: 'mL/min/1.73m²', direction: 'higher',
    about: 'Estimated kidney filtration rate, calculated from creatinine.' },
  { key: 'creatinine', name: 'Creatinine', labels: ['Creatinine'], panel: 'kidney', unit: 'umol/L', direction: 'range' },
  { key: 'uacr', name: 'Urine albumin/creatinine', labels: ['Albumin/Creatinine Ratio', 'Urine ACR'], panel: 'kidney', unit: 'mg/mmol', direction: 'lower' },
  { key: 'uric_acid', name: 'Uric acid', labels: ['Uric Acid', 'Urate'], panel: 'kidney', unit: 'umol/L', direction: 'lower' },
  { key: 'sodium', name: 'Sodium', labels: ['Sodium'], panel: 'kidney', unit: 'mmol/L', direction: 'range' },
  { key: 'potassium', name: 'Potassium', labels: ['Potassium'], panel: 'kidney', unit: 'mmol/L', direction: 'range' },

  // Liver
  { key: 'alt', name: 'ALT', labels: ['Alanine Aminotransferase', 'ALT'], panel: 'liver', unit: 'U/L', direction: 'lower',
    about: 'Alanine aminotransferase, a liver enzyme. Rises with liver stress or fatty liver.' },
  { key: 'ast', name: 'AST', labels: ['Aspartate Aminotransferase', 'AST'], panel: 'liver', unit: 'U/L', direction: 'lower' },
  { key: 'alp', name: 'Alkaline phosphatase', labels: ['Alkaline Phosphatase'], panel: 'liver', unit: 'U/L', direction: 'range' },
  { key: 'ggt', name: 'GGT', labels: ['Gamma Glutamyltransferase', 'GGT'], panel: 'liver', unit: 'U/L', direction: 'lower' },
  { key: 'bilirubin', name: 'Bilirubin', labels: ['Bilirubin, Total', 'Bilirubin Total', 'Total Bilirubin'], panel: 'liver', unit: 'umol/L', direction: 'range' },
  { key: 'albumin', name: 'Albumin', labels: ['Albumin'], panel: 'liver', unit: 'g/L', direction: 'range' },

  // Blood count
  { key: 'hemoglobin', name: 'Hemoglobin', labels: ['Hemoglobin'], panel: 'cbc', unit: 'g/L', direction: 'range',
    about: 'Oxygen-carrying protein in red blood cells.' },
  { key: 'wbc', name: 'White blood cells', labels: ['WBC'], panel: 'cbc', unit: '×10⁹/L', direction: 'range' },
  { key: 'rbc', name: 'Red blood cells', labels: ['RBC'], panel: 'cbc', unit: '×10¹²/L', direction: 'range' },
  { key: 'hct', name: 'Hematocrit', labels: ['Hematocrit'], panel: 'cbc', unit: 'L/L', direction: 'range' },
  { key: 'platelets', name: 'Platelets', labels: ['Platelet Count', 'Platelets'], panel: 'cbc', unit: '×10⁹/L', direction: 'range' },
  { key: 'mcv', name: 'MCV', labels: ['MCV'], panel: 'cbc', unit: 'fL', direction: 'range' },
  { key: 'mch', name: 'MCH', labels: ['MCH'], panel: 'cbc', unit: 'pg', direction: 'range' },
  { key: 'mchc', name: 'MCHC', labels: ['MCHC'], panel: 'cbc', unit: 'g/L', direction: 'range' },
  { key: 'rdw', name: 'RDW', labels: ['RDW'], panel: 'cbc', unit: '%', direction: 'range' },
  { key: 'mpv', name: 'MPV', labels: ['MPV'], panel: 'cbc', unit: 'fL', direction: 'range' },
  { key: 'nrbc', name: 'Nucleated RBCs', labels: ['Nucleated RBCs', 'Nucleated RBC'], panel: 'cbc', unit: '×10⁹/L', direction: 'lower' },

  // Differential
  { key: 'neutrophils', name: 'Neutrophils', labels: ['Neutrophils'], panel: 'diff', unit: '×10⁹/L', direction: 'range' },
  { key: 'lymphocytes', name: 'Lymphocytes', labels: ['Lymphocytes'], panel: 'diff', unit: '×10⁹/L', direction: 'range' },
  { key: 'monocytes', name: 'Monocytes', labels: ['Monocytes'], panel: 'diff', unit: '×10⁹/L', direction: 'range' },
  { key: 'eosinophils', name: 'Eosinophils', labels: ['Eosinophils'], panel: 'diff', unit: '×10⁹/L', direction: 'range' },
  { key: 'basophils', name: 'Basophils', labels: ['Basophils'], panel: 'diff', unit: '×10⁹/L', direction: 'range' },
  { key: 'ig', name: 'Immature granulocytes', labels: ['Granulocytes Immature', 'Immature Granulocytes'], panel: 'diff', unit: '×10⁹/L', direction: 'lower' },

  // Iron & vitamins
  { key: 'ferritin', name: 'Ferritin', labels: ['Ferritin'], panel: 'iron', unit: 'ug/L', direction: 'range',
    about: 'Iron stores. Above 100 ug/L means normal stores; below 30 suggests deficiency.' },
  { key: 'b12', name: 'Vitamin B12', labels: ['Vitamin B12', 'Vitamin B12 (Cobalamin)'], panel: 'iron', unit: 'pmol/L', direction: 'higher',
    about: 'Above 220 pmol/L: deficiency unlikely. 150–220: borderline.' },
  { key: 'iron', name: 'Iron', labels: ['Iron'], panel: 'iron', unit: 'umol/L', direction: 'range' },
  { key: 'tsat', name: 'Transferrin saturation', labels: ['Transferrin Saturation', 'Iron Saturation'], panel: 'iron', unit: '', direction: 'range' },
  { key: 'folate', name: 'Folate', labels: ['Folate', 'Folate, Serum'], panel: 'iron', unit: 'nmol/L', direction: 'higher' },
  { key: 'vitd', name: 'Vitamin D', labels: ['Vitamin D 25 Hydroxy', '25-Hydroxyvitamin D', 'Vitamin D, 25-Hydroxy', 'Vitamin D'], panel: 'iron', unit: 'nmol/L', direction: 'higher' },

  // Thyroid
  { key: 'tsh', name: 'TSH', labels: ['TSH'], panel: 'thyroid', unit: 'mU/L', direction: 'range',
    about: 'Thyroid-stimulating hormone. The first-line thyroid screen.' },
  { key: 'ft4', name: 'Free T4', labels: ['Free T4', 'FT4'], panel: 'thyroid', unit: 'pmol/L', direction: 'range' },
  { key: 'ft3', name: 'Free T3', labels: ['Free T3', 'FT3'], panel: 'thyroid', unit: 'pmol/L', direction: 'range' },

  // Hormones
  { key: 'testosterone', name: 'Testosterone', labels: ['Testosterone', 'Testosterone, Total'], panel: 'hormones', unit: 'nmol/L', direction: 'range' },
  { key: 'cortisol', name: 'AM cortisol', labels: ['AM Cortisol'], panel: 'hormones', unit: 'nmol/L', direction: 'range' },

  // Inflammation
  { key: 'crp', name: 'hs-CRP', labels: ['C Reactive Protein (High Sensitivity)', 'C Reactive Protein', 'hs-CRP'], panel: 'inflammation', unit: 'mg/L', direction: 'lower',
    about: 'High-sensitivity C-reactive protein. Above 2.0 mg/L is a cardiovascular risk-enhancing factor.' },
  { key: 'homocysteine', name: 'Homocysteine', labels: ['Homocysteine'], panel: 'inflammation', unit: 'umol/L', direction: 'lower' },

  // Prostate
  { key: 'psa', name: 'PSA', labels: ['Prostate Specific Ag', 'Prostate Specific Antigen', 'PSA'], panel: 'prostate', unit: 'ug/L', direction: 'lower',
    about: 'Prostate-specific antigen. Trends are only comparable within the same lab.' },

  // Muscle
  { key: 'ck', name: 'Creatine kinase', labels: ['Creatine Kinase'], panel: 'muscle', unit: 'U/L', direction: 'lower' },

  // Immunology
  { key: 'rf', name: 'Rheumatoid factor', labels: ['Rheumatoid Factor'], panel: 'immunology', unit: 'kU/L', direction: 'lower' },
  { key: 'ana', name: 'Antinuclear antibodies', labels: ['Nuclear Ab'], panel: 'immunology', unit: 'ratio', direction: 'lower' },

  // Urinalysis (only matched inside the urinalysis section)
  { key: 'u_ph', name: 'pH', labels: ['pH'], panel: 'urine', unit: '', direction: 'range', urine: true },
  { key: 'u_sg', name: 'Specific gravity', labels: ['Specific Gravity'], panel: 'urine', unit: '', direction: 'range', urine: true },
  { key: 'u_protein', name: 'Protein', labels: ['Protein'], panel: 'urine', unit: 'g/L', direction: 'lower', urine: true },
  { key: 'u_glucose', name: 'Glucose', labels: ['Glucose'], panel: 'urine', unit: 'mmol/L', direction: 'lower', urine: true },
  { key: 'u_ketones', name: 'Ketones', labels: ['Ketones'], panel: 'urine', unit: 'mmol/L', direction: 'lower', urine: true,
    about: 'Ketones show up in urine after long fasts or very low-carb eating.' },
  { key: 'u_blood', name: 'Blood', labels: ['Hemoglobin'], panel: 'urine', unit: '', direction: 'lower', urine: true },
  { key: 'u_nitrite', name: 'Nitrite', labels: ['Nitrite'], panel: 'urine', unit: '', direction: 'lower', urine: true },
  { key: 'u_leukocytes', name: 'Leukocytes', labels: ['Leukocytes'], panel: 'urine', unit: '', direction: 'lower', urine: true },
];

export const ANALYTE_BY_KEY: Record<string, Analyte> = Object.fromEntries(ANALYTES.map((a) => [a.key, a]));

export function analyteFor(key: string, fallbackName?: string): Analyte {
  return (
    ANALYTE_BY_KEY[key] ?? {
      key,
      name: fallbackName ?? key,
      labels: [],
      panel: 'other',
      direction: 'range',
    }
  );
}
