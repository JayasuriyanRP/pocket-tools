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
}

export const categories = ['All tools', 'Images', 'PDFs', 'Video', 'Text & code'];
export const tools: Tool[] = [
  { id: 'image-compressor', name: 'Image compressor', category: 'Images', icon: 'compress', description: 'Less file size. All the good pixels.', tag: 'Popular', accept: 'image/jpeg,image/png,image/webp', multiple: true },
  { id: 'image-resizer', name: 'Image resizer', category: 'Images', icon: 'resize', description: 'The perfect dimensions for anywhere.', accept: 'image/jpeg,image/png,image/webp', multiple: true },
  { id: 'image-converter', name: 'Image converter', category: 'Images', icon: 'image', description: 'Switch between JPG, PNG, and WebP.', accept: 'image/jpeg,image/png,image/webp', multiple: true },
  { id: 'pdf-merge', name: 'Merge PDFs', category: 'PDFs', icon: 'merge', description: 'Bring your documents together.', tag: 'Popular', accept: 'application/pdf', multiple: true },
  { id: 'pdf-extract', name: 'Extract PDF pages', category: 'PDFs', icon: 'split', description: 'Keep just the pages you need.', accept: 'application/pdf' },
  { id: 'images-pdf', name: 'Images to PDF', category: 'PDFs', icon: 'pdf', description: 'Turn your pictures into a document.', accept: 'image/jpeg,image/png,image/webp', multiple: true },
  { id: 'video-compressor', name: 'Video compressor', category: 'Video', icon: 'video', description: 'Smaller videos, ready to share.', tag: 'Heavy-duty', accept: 'video/*' },
  { id: 'video-audio', name: 'Video to audio', category: 'Video', icon: 'audio', description: 'Give your soundtrack its own file.', accept: 'video/*' },
  { id: 'word-counter', name: 'Word counter', category: 'Text & code', icon: 'text', description: 'Words, characters, and reading time.', text: true },
  { id: 'json-formatter', name: 'JSON formatter', category: 'Text & code', icon: 'code', description: 'Make messy JSON make sense.', text: true },
  { id: 'base64', name: 'Base64 encoder', category: 'Text & code', icon: 'binary', description: 'Encode and decode Unicode text.', text: true },
  { id: 'url-encoder', name: 'URL encoder', category: 'Text & code', icon: 'link', description: 'Make your text URL-friendly.', text: true },
];
