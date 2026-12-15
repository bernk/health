import { describe, expect, it } from 'vitest';
import { parseReport } from './parse.ts';

// Synthetic report in the LifeLabs layout (made-up values).
const SAMPLE = `
Patient: DOE, JANE                                         Lab No: 99-123456789
                                                           Reported by: LifeLabs
PHN: 0000000000 BC                                         Collected on: Mar 07 2025 08:15
Test                                   Flag     Result     Reference Range - Units
General Comments
   Hours After Meal
     hours pc: 12.5
Hematology
   WBC                                          6.1        4.0-10.0 10*9/L
   Hemoglobin                                   141        135-170 g/L
   MPV                                  L       9.0        9.5-12.5 fL     PH
Urinalysis
   Urine Chemistry
     Glucose                                    Neg        Negative mmol/L
     Ketones                            A       3.9        Negative mmol/L
     Hemoglobin                                 Neg        Negative RBC/uL
     Specific Gravity                           =>1.030
General Chemistry
   Glucose Fasting                              5.1        3.3-5.5 mmol/L
   Hemoglobin A1C
   Hemoglobin A1C                               5.2        4.5-5.9 %
   Estimated GFR                                98         >=60
   Units for eGFR are mL/min/1.73sq.m
Lipids
   Cholesterol                          A       5.40       2.00-5.19 mmol/L
   LDL Cholesterol                              3.10       1.50-3.40 mmol/L
   is <= 2.00 mmol/L. If triglycerides are
   HDL Cholesterol                              1.20       >0.99 mmol/L
   Triglycerides                                0.90       <2.21 mmol/L
Serum Proteins
   C Reactive Protein (High Sensitivity)        <0.3       <4.8 mg/L
   Apolipoprotein B                             0.92       <1.00 g/L
   Vitamin Q Index                              12.0       5.0-20.0 U/L
`;

describe('parseReport', () => {
  const d = parseReport(SAMPLE);
  const by = Object.fromEntries(d.results.map((r) => [r.analyte, r]));

  it('reads report metadata', () => {
    expect(d.collected_on).toBe('2025-03-07');
    expect(d.collected_time).toBe('08:15');
    expect(d.lab).toBe('LifeLabs');
    expect(d.lab_no).toBe('99-123456789');
    expect(d.fasting_hours).toBe(12.5);
  });

  it('parses values, flags, ranges and units', () => {
    expect(by.wbc).toMatchObject({ value: 6.1, ref_low: 4, ref_high: 10, unit: '×10⁹/L', flag: null });
    expect(by.mpv).toMatchObject({ value: 9, flag: 'L', unit: 'fL' });
    expect(by.total_chol).toMatchObject({ value: 5.4, flag: 'A', value_text: '5.40' });
    expect(by.hdl).toMatchObject({ ref_low: 0.99, ref_high: null });
    expect(by.tg).toMatchObject({ ref_low: null, ref_high: 2.21 });
    expect(by.egfr).toMatchObject({ value: 98, ref_low: 60, unit: 'mL/min/1.73m²' });
    expect(by.crp).toMatchObject({ value: 0.3, value_text: '<0.3' });
  });

  it('keeps urine and blood analytes apart', () => {
    expect(by.hemoglobin.value).toBe(141);
    expect(by.u_blood.value_text).toBe('Negative');
    expect(by.u_glucose.value_text).toBe('Negative');
    expect(by.glucose.value).toBe(5.1);
    expect(by.u_ketones).toMatchObject({ value: 3.9, flag: 'A', ref_text: 'Negative' });
    expect(by.u_sg.value).toBe(1.03);
    expect(by.a1c.value).toBe(5.2);
  });

  it('ignores comment lines and captures unknown tests with a range', () => {
    expect(by.ldl.value).toBe(3.1);
    expect(by.apob.value).toBe(0.92);
    expect(by.x_vitamin_q_index).toMatchObject({ label: 'Vitamin Q Index', value: 12, unit: 'U/L' });
    expect(d.results.length).toBe(17);
  });
});
