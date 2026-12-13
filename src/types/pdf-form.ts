export interface PDFFormField {
  id: string;
  name: string;
  source: string;
  kind: 'text' | 'checkbox' | 'dropdown' | 'radio';
  value: string | boolean;
  options: string[];
  readOnly: boolean;
  maxLength?: number;
}
export type PDFFormValues = Record<string, string | boolean>;
