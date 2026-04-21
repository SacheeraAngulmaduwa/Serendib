/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useRef } from 'react';
import { GoogleGenAI, Type } from "@google/genai";
import { 
  Camera, 
  Layout, 
  Send, 
  Loader2, 
  Download, 
  Trash2, 
  Plus,
  Play,
  Image as ImageIcon,
  ChevronRight,
  Globe
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

interface Scene {
  id: string;
  title: string;
  description: string;
  visualPrompt: string;
  image?: string;
  loading?: boolean;
  error?: string;
}

export default function App() {
  const [script, setScript] = useState('');
  const [scenes, setScenes] = useState<Scene[]>([]);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isGeneratingAll, setIsGeneratingAll] = useState(false);
  const [language, setLanguage] = useState<'EN' | 'SI'>('EN');

  const contentRef = useRef<HTMLDivElement>(null);

  const t = {
    EN: {
      title: "යං Storyboard AI",
      tagline: "Visualize your story. One frame at a time.",
      scriptPlaceholder: "Paste your script here... \nExample: A traveler walks through a traditional Korean village as cherry blossoms fall. They meet a friendly local who points towards a hidden temple.",
      generateButton: "Generate Storyboard",
      analyzing: "Analyzing Script...",
      generating: "Generating Visuals...",
      emptyState: "Upload or paste your script to begin the visual journey.",
      download: "Download Storyboard",
      clear: "Clear All",
      scene: "Scene",
      visualPrompt: "Visual Direction",
      generateImage: "Generate Image",
      sinhalaMode: "සිංහල",
      englishMode: "English"
    },
    SI: {
      title: "යං Storyboard AI",
      tagline: "ඔබේ කතාව දෘශ්‍යමාන කරන්න. එක් රූපයකින් පියවරෙන් පියවර.",
      scriptPlaceholder: "ඔබේ පිටපත මෙහි ඇතුළත් කරන්න... \nඋදාහරණ: සංචාරකයෙක් සාම්ප්‍රදායික කොරියානු ගම්මානයක් හරහා ඇවිද යන අතර සකුරා මල් වැටේ. ඔහුට රහස් විහාරස්ථානයක් දෙසට යොමු කරන මිත්‍රශීලී ප්‍රදේශවාසියෙකු මුණගැසේ.",
      generateButton: "පිටපත විශ්ලේෂණය කරන්න",
      analyzing: "පිටපත විශ්ලේෂණය කරමින්...",
      generating: "රූප නිර්මාණය කරමින්...",
      emptyState: "දෘශ්‍ය ගමන ආරම්භ කිරීමට ඔබේ පිටපත ඇතුළත් කරන්න.",
      download: "බාගත කරන්න",
      clear: "සියල්ල ඉවත් කරන්න",
      scene: "දර්ශනය",
      visualPrompt: "දෘශ්‍ය උපදෙස්",
      generateImage: "රූපය සාදන්න",
      sinhalaMode: "සිංහල",
      englishMode: "English"
    }
  }[language];

  async function analyzeScript() {
    if (!script.trim()) return;
    setIsAnalyzing(true);
    setScenes([]);

    try {
      const response = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: `Analyze the following script and break it down into a sequence of distinctive visual scenes for a storyboard. 
        For each scene, provide a Title, a short Description of the action, and a 'Visual Prompt' that can be used by an AI image generator to create a high-quality cinematic storyboard panel.
        
        Script:
        ${script}

        Preferred Language for Titles/Descriptions: ${language === 'SI' ? 'Sinhala (and include English translations in brackets)' : 'English'}
        `,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                title: { type: Type.STRING },
                description: { type: Type.STRING },
                visualPrompt: { type: Type.STRING }
              },
              required: ['title', 'description', 'visualPrompt']
            }
          }
        }
      });

      const parsedScenes = JSON.parse(response.text) as any[];
      const scenesWithId = parsedScenes.map((s, index) => ({
        ...s,
        id: crypto.randomUUID(),
        loading: false
      }));

      setScenes(scenesWithId);
    } catch (error) {
      console.error("Analysis failed:", error);
      alert("Failed to analyze script. Please try again.");
    } finally {
      setIsAnalyzing(false);
    }
  }

  async function generateImageForScene(sceneId: string) {
    const scene = scenes.find(s => s.id === sceneId);
    if (!scene) return;

    setScenes(prev => prev.map(s => s.id === sceneId ? { ...s, loading: true, error: undefined } : s));

    try {
      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash-image',
        contents: {
          parts: [
            { text: `Detailed cinematic storyboard panel, professional film illustration, digital art style: ${scene.visualPrompt}` }
          ]
        },
        config: {
          imageConfig: {
            aspectRatio: "16:9"
          }
        }
      });

      let base64Image = "";
      for (const part of response.candidates?.[0]?.content.parts || []) {
        if (part.inlineData) {
          base64Image = `data:image/png;base64,${part.inlineData.data}`;
          break;
        }
      }

      if (base64Image) {
        setScenes(prev => prev.map(s => s.id === sceneId ? { ...s, image: base64Image, loading: false } : s));
      } else {
        throw new Error("No image generated in response");
      }
    } catch (error) {
      console.error("Image generation failed:", error);
      setScenes(prev => prev.map(s => s.id === sceneId ? { ...s, loading: false, error: "Failed to generate image." } : s));
    }
  }

  async function generateAllImages() {
    setIsGeneratingAll(true);
    for (const scene of scenes) {
      if (!scene.image) {
        await generateImageForScene(scene.id);
      }
    }
    setIsGeneratingAll(false);
  }

  return (
    <div className="min-h-screen bg-brand-bg flex flex-col md:flex-row font-sans selection:bg-brand-primary/20">
      {/* Sidebar - Script Input */}
      <aside className="w-full md:w-[400px] bg-brand-secondary text-white p-6 flex flex-col gap-6 md:sticky md:top-0 md:h-screen overflow-y-auto">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="bg-brand-primary p-2 rounded-lg">
              <Camera className="w-6 h-6 text-white" />
            </div>
            <h1 className="font-display font-bold text-xl tracking-tight">{t.title}</h1>
          </div>
          <button 
            onClick={() => setLanguage(language === 'EN' ? 'SI' : 'EN')}
            className="flex items-center gap-1 text-xs opacity-70 hover:opacity-100 transition-opacity bg-white/10 px-2 py-1 rounded"
          >
            <Globe className="w-3 h-3" />
            {language === 'EN' ? t.sinhalaMode : t.englishMode}
          </button>
        </div>

        <div className="space-y-2">
          <p className="text-sm font-medium text-white/80">{t.tagline}</p>
        </div>

        <div className="flex-1 flex flex-col gap-4">
          <div className="relative group">
            <textarea
              value={script}
              onChange={(e) => setScript(e.target.value)}
              placeholder={t.scriptPlaceholder}
              className="w-full h-64 md:h-[calc(100vh-450px)] bg-white/5 border border-white/20 rounded-xl p-4 text-sm focus:outline-none focus:ring-2 focus:ring-brand-primary/50 transition-all resize-none placeholder:text-white/30"
            />
            <div className="absolute inset-0 rounded-xl bg-gradient-to-b from-transparent to-black/20 pointer-events-none" />
          </div>

          <button
            onClick={analyzeScript}
            disabled={isAnalyzing || !script.trim()}
            className="w-full bg-brand-primary hover:bg-brand-primary/90 disabled:bg-slate-700 text-white font-bold py-4 rounded-xl flex items-center justify-center gap-2 transition-transform active:scale-[0.98] shadow-lg shadow-brand-primary/20"
          >
            {isAnalyzing ? <Loader2 className="w-5 h-5 animate-spin" /> : <Play className="w-5 h-5 fill-current" />}
            {isAnalyzing ? t.analyzing : t.generateButton}
          </button>

          {scenes.length > 0 && !isAnalyzing && (
            <div className="flex gap-2">
              <button
                onClick={generateAllImages}
                disabled={isGeneratingAll}
                className="flex-1 bg-brand-accent hover:bg-brand-accent/90 text-brand-secondary font-bold py-3 rounded-xl flex items-center justify-center gap-2 transition-all"
              >
                {isGeneratingAll ? <Loader2 className="w-4 h-4 animate-spin" /> : <ImageIcon className="w-4 h-4" />}
                {isGeneratingAll ? t.generating : t.generateImage + ' (All)'}
              </button>
              <button
                onClick={() => { setScenes([]); setScript(''); }}
                className="p-3 bg-white/10 hover:bg-white/20 rounded-xl transition-colors"
                title={t.clear}
              >
                <Trash2 className="w-5 h-5 text-white/70" />
              </button>
            </div>
          )}
        </div>

        <footer className="mt-auto pt-6 border-t border-white/10 text-[10px] text-white/40 uppercase tracking-widest text-center">
          Powered by යං and Gemini AI
        </footer>
      </aside>

      {/* Main Content - Storyboard Grid */}
      <main className="flex-1 p-6 md:p-12 overflow-y-auto" ref={contentRef}>
        <AnimatePresence mode="wait">
          {scenes.length === 0 ? (
            <motion.div 
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="h-full flex flex-col items-center justify-center text-center space-y-6 max-w-md mx-auto"
            >
              <div className="w-24 h-24 bg-brand-secondary/5 rounded-full flex items-center justify-center">
                <Layout className="w-12 h-12 text-brand-secondary opacity-20" />
              </div>
              <p className="text-slate-400 font-medium leading-relaxed">
                {t.emptyState}
              </p>
            </motion.div>
          ) : (
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="grid grid-cols-1 xl:grid-cols-2 gap-8"
            >
              {scenes.map((scene, index) => (
                <motion.div
                  key={scene.id}
                  layout
                  initial={{ opacity: 0, y: 40 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: index * 0.1 }}
                  className="bg-white rounded-2xl shadow-xl shadow-slate-200/50 overflow-hidden flex flex-col group border border-slate-100"
                >
                  <div className="relative aspect-video bg-slate-100 overflow-hidden">
                    {scene.image ? (
                      <img 
                        src={scene.image} 
                        alt={scene.title}
                        className="w-full h-full object-cover"
                        referrerPolicy="no-referrer"
                      />
                    ) : (
                      <div className="absolute inset-0 flex flex-col items-center justify-center p-8 space-y-4">
                        {scene.loading ? (
                          <>
                            <Loader2 className="w-10 h-10 text-brand-primary animate-spin" />
                            <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">{t.generating}</span>
                          </>
                        ) : (
                          <>
                            <div className="w-16 h-16 bg-slate-200 rounded-full flex items-center justify-center">
                              <ImageIcon className="w-8 h-8 text-slate-300" />
                            </div>
                            <button 
                              onClick={() => generateImageForScene(scene.id)}
                              className="px-6 py-2 bg-brand-secondary text-white rounded-full text-xs font-bold hover:bg-brand-primary transition-colors flex items-center gap-2"
                            >
                              <Play className="w-3 h-3 fill-current" />
                              {t.generateImage}
                            </button>
                          </>
                        )}
                        {scene.error && <p className="text-red-500 text-xs font-medium">{scene.error}</p>}
                      </div>
                    )}
                    
                    <div className="absolute top-4 left-4 bg-brand-secondary text-white px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-widest">
                      {t.scene} {index + 1}
                    </div>

                    {scene.image && (
                      <button 
                        onClick={() => generateImageForScene(scene.id)}
                        className="absolute bottom-4 right-4 p-2 bg-white/90 hover:bg-white text-brand-secondary rounded-full shadow-lg transition-transform hover:scale-110 opacity-0 group-hover:opacity-100"
                        title="Regenerate"
                      >
                        <Loader2 className={`w-4 h-4 ${scene.loading ? 'animate-spin' : ''}`} />
                      </button>
                    )}
                  </div>

                  <div className="p-6 flex-1 flex flex-col gap-4">
                    <div className="space-y-1">
                      <h3 className="font-display font-bold text-lg text-brand-secondary leading-tight">{scene.title}</h3>
                      <p className="text-sm text-slate-500 line-clamp-2 leading-relaxed">{scene.description}</p>
                    </div>

                    <div className="mt-auto pt-4 border-t border-slate-50 space-y-2">
                       <h4 className="text-[10px] font-bold text-brand-primary uppercase tracking-widest">{t.visualPrompt}</h4>
                       <div className="bg-slate-50 p-3 rounded-lg border border-slate-100 italic text-[11px] text-slate-600 leading-relaxed">
                        {scene.visualPrompt}
                       </div>
                    </div>
                  </div>
                </motion.div>
              ))}

              <div className="xl:col-span-2 py-12 flex justify-center">
                <button 
                  onClick={() => window.print()}
                  className="px-8 py-3 bg-white border border-slate-200 text-slate-600 rounded-full text-sm font-bold flex items-center gap-2 hover:bg-slate-50 transition-colors shadow-sm"
                >
                  <Download className="w-4 h-4" />
                  {t.download}
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </main>
    </div>
  );
}
