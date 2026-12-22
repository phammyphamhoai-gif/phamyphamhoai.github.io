
export type TabType = 'newImage' | 'editImage';

export interface CheckboxOption {
  id: string;
  label: string;
  value: string;
}

export type TextPosition = 
  | 'top-left' | 'top-center' | 'top-right'
  | 'center-left' | 'center' | 'center-right'
  | 'bottom-left' | 'bottom-center' | 'bottom-right';
