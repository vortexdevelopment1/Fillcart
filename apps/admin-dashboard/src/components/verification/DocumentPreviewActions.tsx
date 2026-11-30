import React from 'react';
import { Download, Eye } from 'lucide-react';

interface DocumentPreviewTileProps {
  documentName: string;
  onPreview: () => void;
}

interface DocumentDownloadButtonProps {
  documentName: string;
  fileUrl?: string | null;
  onPreview: () => void;
}

export const DocumentPreviewTile: React.FC<DocumentPreviewTileProps> = ({ documentName, onPreview }) => (
  <button
    type="button"
    onClick={onPreview}
    className="w-[56px] h-[56px] rounded-[12px] bg-neutral/80 hover:bg-secondary/15 flex-shrink-0 flex flex-col items-center justify-center cursor-pointer transition-colors group focus:outline-none focus:ring-2 focus:ring-secondary border border-primary/10 shadow-2xs"
    aria-label={`Preview ${documentName}`}
  >
    <Eye className="w-4 h-4 text-secondary group-hover:text-primary mb-0.5 transition-colors" />
    <span className="text-[10px] font-sans font-medium text-ink/70 group-hover:text-primary leading-none transition-colors">
      Preview
    </span>
  </button>
);

export const DocumentDownloadButton: React.FC<DocumentDownloadButtonProps> = ({
  documentName,
  fileUrl,
  onPreview,
}) => {
  const handleDownload = () => {
    if (!fileUrl) {
      onPreview();
      return;
    }

    const link = document.createElement('a');
    link.href = fileUrl;
    link.download = `${documentName || 'document'}.jpg`;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    document.body.appendChild(link);
    link.click();
    link.remove();
  };

  return (
    <button
      type="button"
      onClick={handleDownload}
      className="w-8 h-8 rounded-full flex items-center justify-center text-ink/65 hover:text-primary hover:bg-neutral transition-all border border-primary/10 focus:outline-none focus:ring-2 focus:ring-secondary focus:ring-offset-2"
      title="Download"
      aria-label="Download document"
    >
      <Download className="w-4 h-4" />
    </button>
  );
};
