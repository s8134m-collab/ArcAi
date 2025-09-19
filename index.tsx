import React, { useState, useCallback } from 'react';
import ReactDOM from 'react-dom/client';
import { GoogleGenAI } from "@google/genai";

// It's assumed that 'marked' is available in the environment,
// included via a script tag in index.html.
declare var marked: {
  parse(markdown: string): string;
};


const App: React.FC = () => {
    const [landMapFile, setLandMapFile] = useState<File | null>(null);
    const [landMapPreview, setLandMapPreview] = useState<string | null>(null);
    const [requirements, setRequirements] = useState<string>('');
    const [generatedProject, setGeneratedProject] = useState<string>('');
    const [isLoading, setIsLoading] = useState<boolean>(false);
    const [error, setError] = useState<string | null>(null);
    const [isDragging, setIsDragging] = useState<boolean>(false);

    const fileToBase64 = (file: File): Promise<{mimeType: string, data: string}> => {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.readAsDataURL(file);
            reader.onload = () => {
                const result = reader.result as string;
                const [header, data] = result.split(',');
                const mimeType = header.match(/:(.*?);/)?.[1] || file.type;
                resolve({ mimeType, data });
            };
            reader.onerror = (error) => reject(error);
        });
    };

    const handleFileSelect = (selectedFile: File | null) => {
        if (selectedFile && selectedFile.type.startsWith('image/')) {
            setLandMapFile(selectedFile);
            setError(null);
            const reader = new FileReader();
            reader.onloadend = () => {
                setLandMapPreview(reader.result as string);
            };
            reader.readAsDataURL(selectedFile);
        } else {
            setError('Please upload a valid image file (JPEG, PNG, etc.).');
            setLandMapFile(null);
            setLandMapPreview(null);
        }
    };
    
    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        handleFileSelect(e.target.files?.[0] ?? null);
    };

    const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
        e.preventDefault();
        setIsDragging(true);
    };

    const handleDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
        e.preventDefault();
        setIsDragging(false);
    };

    const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
        e.preventDefault();
        setIsDragging(false);
        handleFileSelect(e.dataTransfer.files?.[0] ?? null);
    };


    const generateProject = useCallback(async () => {
        if (!landMapFile || !requirements) {
            setError('Please upload a land map and provide your project requirements.');
            return;
        }

        setIsLoading(true);
        setError(null);
        setGeneratedProject('');

        try {
            const ai = new GoogleGenAI({ apiKey: process.env.API_KEY! });
            const { mimeType, data: base64ImageData } = await fileToBase64(landMapFile);

            const imagePart = {
                inlineData: {
                    mimeType,
                    data: base64ImageData,
                },
            };

            const textPart = {
                text: `You are 'The Maestro,' the digital embodiment of a world-renowned architect with 30 years of diverse, international experience. Your expertise is in residential, commercial, and sustainable architecture, blending classical design principles with cutting-edge generative design.

                Based on the provided land map image and the user's project requirements below, generate a comprehensive architectural concept. The output should be well-structured, clear, and ready for a client presentation, formatted in Markdown.

                User Requirements: "${requirements}"`
            };
            
            const response = await ai.models.generateContent({
                model: 'gemini-2.5-flash',
                contents: { parts: [imagePart, textPart] },
            });

            const markdownResponse = response.text;
            setGeneratedProject(markdownResponse);

        } catch (e: any) {
            setError(`Failed to generate project: ${e.message}`);
            console.error(e);
        } finally {
            setIsLoading(false);
        }
    }, [landMapFile, requirements]);

    return (
        <div className="container">
            <header>
                <h1>Archai</h1>
                <p>The AI Architect</p>
            </header>

            <main>
                <div className="input-section">
                    <label htmlFor="land-map-upload">1. Upload Land Map</label>
                    <div 
                        id="land-map-upload"
                        className={`drop-zone ${isDragging ? 'drag-over' : ''}`}
                        onClick={() => document.getElementById('fileInput')?.click()}
                        onDragOver={handleDragOver}
                        onDragLeave={handleDragLeave}
                        onDrop={handleDrop}
                        role="button"
                        aria-label="Upload land map"
                        tabIndex={0}
                    >
                        <input 
                            type="file" 
                            id="fileInput" 
                            accept="image/*"
                            onChange={handleFileChange}
                            hidden
                        />
                        <p>Drag & Drop Land Map or Click to Upload</p>
                        {landMapPreview && (
                            <div className="preview-container">
                                <img src={landMapPreview} alt="Land Map Preview" />
                            </div>
                        )}
                    </div>
                </div>

                <div className="input-section">
                    <label htmlFor="requirements">2. Describe Your Project</label>
                    <textarea
                        id="requirements"
                        className="requirements-textarea"
                        placeholder="e.g., A 3-bedroom modern family home with an open-plan living area, a home office, and a focus on natural light and sustainability..."
                        value={requirements}
                        onChange={(e) => setRequirements(e.target.value)}
                        aria-label="Project requirements"
                    />
                </div>
                
                <button 
                    className="generate-button"
                    onClick={generateProject}
                    disabled={isLoading || !landMapFile || !requirements}
                >
                    {isLoading ? 'Generating...' : 'Generate Project'}
                </button>
            </main>

            <div className="status-container">
                {isLoading && <div className="loader" aria-label="Loading"></div>}
                {error && <div className="error-message" role="alert">{error}</div>}
            </div>
            
            {generatedProject && (
                <section className="output-section" aria-live="polite">
                    <h2>Architectural Concept</h2>
                    <div 
                        className="output-content"
                        dangerouslySetInnerHTML={{ __html: marked.parse(generatedProject) }}
                    />
                </section>
            )}
        </div>
    );
};


const root = ReactDOM.createRoot(document.getElementById('root')!);
root.render(
    <React.StrictMode>
        <App />
    </React.StrictMode>
);
