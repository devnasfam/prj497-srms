import { createContext, useContext } from 'react';

/** What <Field> hands to the control inside it. */
export interface FieldControl {
  id?: string;
  'aria-describedby'?: string;
  'aria-invalid'?: true;
}

export const FieldContext = createContext<FieldControl>({});
export const useFieldControl = () => useContext(FieldContext);
