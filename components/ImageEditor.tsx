import React, { useState, useRef } from 'react';
import { Upload, Sparkles, Loader2, Image as ImageIcon } from 'lucide-react';
import { editImageWithGemini } from '../services/geminiService';

const ImageEditor: React.FC = () => {
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const [prompt, setPrompt] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [generatedImage, setGeneratedImage] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setSelectedImage(reader.result as string);
        setGeneratedImage(null); // Reset previous generation
      };
      reader.readAsDataURL(file);
    }
  };

  const handleGenerate = async () => {
    if (!selectedImage || !prompt) return;

    setIsLoading(true);
    try {
      // Extract mime type
      const match = selectedImage.match(/^data:(image\/[a-zA-Z]+);base64,/);
      const mimeType = match ? match[1] : 'image/jpeg';
      
      const result = await editImageWithGemini(selectedImage, mimeType, prompt);
      if (result) {
        setGeneratedImage(result);
      } else {
        alert("Failed to generate image. Try a different prompt.");
      }
    } catch (error) {
        console.error(error);
      alert("Error generating image. Check console.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex flex-col h-full bg-white p-4">
      <div className="mb-6">
        <h2 className="text-xl font-bold text-gray-800 mb-2 flex items-center gap-2">
           <Sparkles className="w-5 h-5 text-purple-600" />
           AI Image Magic
        </h2>
        <p className="text-sm text-gray-500">
          Upload a QR code or any image and use Gemini 2.5 Flash to edit it.
        </p>
      </div>

      <div className="flex-1 overflow-y-auto space-y-6 pb-20">
        {/* Upload Area */}
        <div 
            onClick={() => fileInputRef.current?.click()}
            className="border-2 border-dashed border-gray-300 rounded-xl p-8 flex flex-col items-center justify-center cursor-pointer hover:bg-gray-50 transition-colors"
        >
            {selectedImage ? (
                <img src={selectedImage} alt="Original" className="max-h-64 object-contain rounded-md" />
            ) : (
                <div className="text-center text-gray-400">
                    <Upload className="w-12 h-12 mx-auto mb-2" />
                    <p>Tap to upload image</p>
                </div>
            )}
            <input 
                type="file" 
                ref={fileInputRef} 
                onChange={handleFileChange} 
                accept="image/*" 
                className="hidden" 
            />
        </div>

        {/* Controls */}
        <div className="space-y-4">
            <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                    What should AI do?
                </label>
                <textarea
                    value={prompt}
                    onChange={(e) => setPrompt(e.target.value)}
                    placeholder="e.g., Make it look like a neon sign, Clean up the background..."
                    className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-purple-500 outline-none resize-none h-24"
                />
            </div>

            <button
                onClick={handleGenerate}
                disabled={!selectedImage || !prompt || isLoading}
                className="w-full bg-purple-600 text-white py-3 rounded-lg font-semibold flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
            >
                {isLoading ? <Loader2 className="w-5 h-5 animate-spin" /> : <Sparkles className="w-5 h-5" />}
                {isLoading ? 'Processing...' : 'Generate with Gemini'}
            </button>
        </div>

        {/* Result Area */}
        {generatedImage && (
            <div className="border border-green-200 bg-green-50 rounded-xl p-4">
                <h3 className="text-sm font-bold text-green-800 mb-2">AI Result:</h3>
                <img src={generatedImage} alt="AI Generated" className="w-full rounded-md shadow-sm" />
                <a 
                    href={generatedImage} 
                    download="gemini_edit.png"
                    className="block text-center mt-3 text-green-700 font-medium hover:underline"
                >
                    Download Image
                </a>
            </div>
        )}
      </div>
    </div>
  );
};

export default ImageEditor;