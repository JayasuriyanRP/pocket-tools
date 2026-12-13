export interface Tool {
  id: string;
  name: string;
  category: string;
  icon: string;
  description: string;
  tag?: string;
  accept?: string;
  multiple?: boolean;
  text?: boolean;
  embed?: string;
}
