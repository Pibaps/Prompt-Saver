// File Manager Service - Handles local file uploads and management
// Only accepts text-based files, no binaries

// Allowed text file extensions
const ALLOWED_EXTENSIONS = [
  '.txt', '.csv', '.c', '.cpp', '.java', '.py', '.js', '.ts', '.jsx', '.tsx',
  '.html', '.css', '.json', '.md', '.markdown', '.lst', '.xml', '.yaml', '.yml',
  '.log', '.sql', '.sh', '.bash', '.ini', '.conf', '.config', '.env',
  '.rb', '.go', '.rs', '.swift', '.kt', '.scala', '.php', '.pl', '.r',
  '.tex', '.rst', '.adoc', '.toml', '.gitignore', '.dockerignore'
];

// Maximum file size: 10MB
const MAX_FILE_SIZE = 10 * 1024 * 1024;

/**
 * Validate if a file is acceptable (text-based and within size limit)
 */
export function isValidFile(file) {
  if (!file || !file.name) return { valid: false, error: 'Fichier invalide' };

  // Check file size
  if (file.size > MAX_FILE_SIZE) {
    return { valid: false, error: `Fichier trop volumineux (max 10MB). Taille: ${(file.size / 1024 / 1024).toFixed(2)}MB` };
  }

  // Check extension
  const fileName = file.name.toLowerCase();
  const hasValidExtension = ALLOWED_EXTENSIONS.some(ext => fileName.endsWith(ext));

  if (!hasValidExtension) {
    return { valid: false, error: `Extension non autorisée. Extensions acceptées: ${ALLOWED_EXTENSIONS.join(', ')}` };
  }

  // Check MIME type (additional safety, but not foolproof)
  const mimeType = file.type.toLowerCase();
  const isBinaryMime = 
    mimeType.includes('image/') ||
    mimeType.includes('video/') ||
    mimeType.includes('audio/') ||
    mimeType.includes('application/pdf') ||
    mimeType.includes('application/zip') ||
    mimeType.includes('application/x-') ||
    mimeType.includes('application/octet-stream');

  if (isBinaryMime && !mimeType.includes('javascript') && !mimeType.includes('json')) {
    return { valid: false, error: 'Type de fichier binaire non autorisé' };
  }

  return { valid: true };
}

/**
 * Read file content as text
 */
export function readFileAsText(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.onload = (event) => {
      try {
        const content = event.target.result;
        
        // Additional check: verify it's actually text (no null bytes)
        if (content.includes('\0')) {
          reject(new Error('Le fichier semble être binaire (contient des caractères null)'));
          return;
        }

        resolve(content);
      } catch (error) {
        reject(new Error(`Erreur lors de la lecture: ${error.message}`));
      }
    };

    reader.onerror = () => {
      reject(new Error('Erreur lors de la lecture du fichier'));
    };

    // Read as text with UTF-8 encoding
    reader.readAsText(file, 'UTF-8');
  });
}

/**
 * Create a file object for storage
 */
export async function createFileObject(file) {
  const validation = isValidFile(file);
  if (!validation.valid) {
    throw new Error(validation.error);
  }

  try {
    const content = await readFileAsText(file);

    return {
      id: `file_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      name: file.name,
      content: content,
      size: file.size,
      length: content.length,
      type: file.type || 'text/plain',
      uploadedAt: new Date().toISOString(),
      // Default to raw content (not summary)
      useMode: 'RAW', // 'RAW' or 'SUMMARY'
      summary: null,
      summaryPrompt: null
    };
  } catch (error) {
    throw new Error(`Impossible de lire le fichier: ${error.message}`);
  }
}

/**
 * Format file size for display
 */
export function formatFileSize(bytes) {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return Math.round(bytes / Math.pow(k, i) * 100) / 100 + ' ' + sizes[i];
}

/**
 * Get file icon based on extension
 */
export function getFileIcon(fileName) {
  const ext = fileName.split('.').pop().toLowerCase();
  
  const iconMap = {
    // Programming languages
    'js': 'fab fa-js-square',
    'ts': 'fab fa-js-square',
    'jsx': 'fab fa-react',
    'tsx': 'fab fa-react',
    'py': 'fab fa-python',
    'java': 'fab fa-java',
    'c': 'fas fa-code',
    'cpp': 'fas fa-code',
    'go': 'fas fa-code',
    'rs': 'fas fa-code',
    'php': 'fab fa-php',
    'rb': 'fas fa-gem',
    
    // Web files
    'html': 'fab fa-html5',
    'css': 'fab fa-css3-alt',
    'json': 'fas fa-brackets-curly',
    
    // Documentation
    'md': 'fab fa-markdown',
    'markdown': 'fab fa-markdown',
    'txt': 'fas fa-file-alt',
    'pdf': 'fas fa-file-pdf',
    
    // Data files
    'csv': 'fas fa-file-csv',
    'xml': 'fas fa-file-code',
    'yaml': 'fas fa-file-code',
    'yml': 'fas fa-file-code',
    'sql': 'fas fa-database',
    
    // Config files
    'conf': 'fas fa-cog',
    'config': 'fas fa-cog',
    'ini': 'fas fa-cog',
    'env': 'fas fa-cog',
    
    // Logs
    'log': 'fas fa-file-alt',
    'lst': 'fas fa-list'
  };
  
  return iconMap[ext] || 'fas fa-file-alt';
}

export default {
  isValidFile,
  readFileAsText,
  createFileObject,
  formatFileSize,
  getFileIcon,
  ALLOWED_EXTENSIONS,
  MAX_FILE_SIZE
};
