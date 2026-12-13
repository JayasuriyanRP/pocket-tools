import { PDFTextField, PDFCheckBox, PDFDropdown, PDFRadioGroup } from 'pdf-lib';
import type { PDFDocument } from 'pdf-lib';
import type { PDFFormField, PDFFormValues } from './types/pdf-form.ts';

export function preparePDFForms(
  document: PDFDocument,
  fileIndex: number,
  source: string,
  values: PDFFormValues,
) {
  const form = document.getForm();
  const fields: PDFFormField[] = [],
    unsupported: string[] = [];
  for (const field of form.getFields()) {
    const id = `${fileIndex}:${field.getName()}`;
    const common = {
      id,
      name: field.getName(),
      source,
      readOnly: field.isReadOnly(),
    };
    const value = Object.hasOwn(values, id) ? values[id] : undefined;
    if (value !== undefined && field.isReadOnly())
      throw new Error(`Form field "${field.getName()}" is read-only.`);
    if (field instanceof PDFTextField) {
      if (value !== undefined) {
        if (typeof value !== 'string' || value.length > 2000)
          throw new Error('Form text must be a string up to 2000 characters.');
        field.setText(value);
      }
      fields.push({
        ...common,
        kind: 'text',
        value: field.getText() ?? '',
        options: [],
        maxLength: field.getMaxLength(),
      });
    } else if (field instanceof PDFCheckBox) {
      if (value !== undefined) {
        if (typeof value !== 'boolean')
          throw new Error('Checkbox values must be true or false.');
        if (value) field.check();
        else field.uncheck();
      }
      fields.push({
        ...common,
        kind: 'checkbox',
        value: field.isChecked(),
        options: [],
      });
    } else if (
      field instanceof PDFRadioGroup ||
      (field instanceof PDFDropdown && !field.isMultiselect())
    ) {
      const options = field.getOptions();
      if (value !== undefined) {
        if (
          typeof value !== 'string' ||
          (value !== '' && !options.includes(value))
        )
          throw new Error('Choose an existing form option.');
        if (value === '') field.clear();
        else field.select(value);
      }
      fields.push({
        ...common,
        kind: field instanceof PDFRadioGroup ? 'radio' : 'dropdown',
        value:
          field instanceof PDFRadioGroup
            ? (field.getSelected() ?? '')
            : (field.getSelected()[0] ?? ''),
        options,
      });
    } else {
      if (value !== undefined)
        throw new Error(
          `Form field "${field.getName()}" is not supported for editing.`,
        );
      unsupported.push(`${source}: ${field.getName()}`);
    }
  }
  if (fields.length > 200)
    throw new Error('A PDF supports at most 200 editable form fields.');
  try {
    form.flatten();
  } catch (failure) {
    throw new Error(
      `PDF form appearances could not be prepared. Edited form text must use Western Latin characters. ${failure instanceof Error ? failure.message : ''}`,
      { cause: failure },
    );
  }
  return { fields, unsupported };
}
