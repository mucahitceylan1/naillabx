import React, { useEffect, useMemo, useState, useRef } from 'react';
import { Upload, Image as ImageIcon, Loader2, AlertCircle, Download, ExternalLink, Sparkles } from 'lucide-react';
import { GoogleGenAI } from "@google/genai";
import { motion, AnimatePresence } from 'framer-motion';
import Button from '../../components/ui/Button';

const fileToBase64 = (file: File): Promise<string> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = error => reject(error);
  });
};

export default function PreviewerPage() {
  const [handImage, setHandImage] = useState<File | null>(null);
  const [designImage, setDesignImage] = useState<File | null>(null);
  const [resultImage, setResultImage] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  
  const [customApiKey, setCustomApiKey] = useState('');
  const [selectedModel, setSelectedModel] = useState('gemini-2.0-flash');
  const [showSettings, setShowSettings] = useState(false);

  const handleGenerate = async () => {
    if (!handImage || !designImage) {
      setError("Lütfen hem el fotoğrafını hem de tasarım fotoğrafını yükleyin.");
      return;
    }

    const apiKeyToUse = customApiKey.trim() || import.meta.env.VITE_GEMINI_API_KEY;

    if (!apiKeyToUse && selectedModel.includes('pro')) {
      setError("Pro modelleri için lütfen bir API Anahtarı girin.");
      setShowSettings(true);
      return;
    }

    if (!apiKeyToUse) {
      setError("AI servislerini kullanabilmek için API anahtarı gereklidir.");
      setShowSettings(true);
      return;
    }

    setIsGenerating(true);
    setError(null);
    setResultImage(null);

    try {
      const ai = new GoogleGenAI(apiKeyToUse);

      const handBase64Full = await fileToBase64(handImage);
      const designBase64Full = await fileToBase64(designImage);

      const handPart = {
        inlineData: {
          data: handBase64Full.split(',')[1],
          mimeType: handImage.type,
        },
      };

      const designPart = {
        inlineData: {
          data: designBase64Full.split(',')[1],
          mimeType: designImage.type,
        },
      };

      const prompt = 'Task: Virtual Nail Art Try-On.\nImage 1: Customer\'s hand.\nImage 2: Target nail design.\nInstruction: Keep the customer\'s hand, pose, skin tone, and the background from Image 1 EXACTLY the same. Apply the nail design from Image 2 onto the customer\'s nails in Image 1.\nCRITICAL: Replicate the exact VARIATION of designs across different fingers. Index finger must match index finger, ring finger must match ring finger, etc. If Image 2 has two solid pink nails, one ombre nail, and one glitter accent nail, you MUST replicate that exact combination and distribution on Image 1. DO NOT apply a single uniform pattern (like all glitter) to all nails. Map each specific finger\'s design 1:1.';

      const response = await ai.models.generateContent({
        model: selectedModel,
        contents: {
          parts: [
            { text: prompt },
            handPart,
            designPart
          ]
        }
      });
      
      let foundImage = false;
      const parts = response.candidates?.[0]?.content?.parts;
      if (parts) {
        for (const part of parts) {
          if (part.inlineData) {
            const base64EncodeString = part.inlineData.data;
            setResultImage(`data:${part.inlineData.mimeType || 'image/png'};base64,${base64EncodeString}`);
            foundImage = true;
            break;
          }
        }
      }

      if (!foundImage) {
        throw new Error("Görüntü oluşturulamadı. Seçilen model görüntü çıktısını desteklemiyor olabilir.");
      }

    } catch (err: unknown) {
      console.error("Generation error:", err);
      const errorMessage = err instanceof Error ? err.message : "Görüntü oluşturma sırasında bir hata oluştu.";
      setError(errorMessage);
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <motion.div 
      initial={{ opacity: 0, y: 10 }} 
      animate={{ opacity: 1, y: 0 }} 
      className="admin-content"
    >
      <header style={{ marginBottom: '40px' }}>
        <span className="section-label">AI Studio</span>
        <h1 className="display-2 font-display">Tasarım Önizleme</h1>
        <p style={{ color: 'var(--color-text-muted)', fontSize: '0.85rem', marginTop: '12px', display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Sparkles size={16} />
          Müşteri fotoğraflarına anında nail art tasarımları uygulayın.
        </p>
      </header>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '24px' }}>
        {/* Sol Kolon: Girdiler */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
          
          {/* Yapılandırma */}
          <section className="card">
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: showSettings ? '20px' : '0' }}>
              <h2 style={{ fontSize: '1rem', fontWeight: 600, flex: 1 }}>Konfigürasyon</h2>
              <button 
                onClick={() => setShowSettings(!showSettings)} 
                style={{ fontSize: '0.75rem', color: 'var(--color-accent)', fontWeight: 600, background: 'none', border: 'none', cursor: 'pointer' }}
              >
                {showSettings ? 'Gizle' : 'Düzenle'}
              </button>
            </div>

            <AnimatePresence>
              {showSettings && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  style={{ overflow: 'hidden' }}
                >
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', paddingTop: '16px', borderTop: '1px solid var(--color-border)' }}>
                    <div>
                      <label style={{ display: 'block', fontSize: '0.75rem', marginBottom: '8px', opacity: 0.6 }}>Yapay Zeka Modeli</label>
                      <select 
                        value={selectedModel}
                        onChange={(e) => setSelectedModel(e.target.value)}
                        style={{ width: '100%', padding: '10px', background: 'var(--color-surface-2)', border: '1px solid var(--color-border)', color: 'var(--color-text)', borderRadius: '8px' }}
                      >
                        <option value="gemini-2.0-flash">Standart (Ücretsiz, Hızlı)</option>
                        <option value="gemini-1.5-pro">Pro (Yüksek Kalite)</option>
                      </select>
                    </div>

                    <div>
                      <label style={{ display: 'block', fontSize: '0.75rem', marginBottom: '8px', opacity: 0.6 }}>Özel API Anahtarı (Opsiyonel)</label>
                      <input 
                        type="password" 
                        value={customApiKey}
                        onChange={(e) => setCustomApiKey(e.target.value)}
                        placeholder="AIzaSy..."
                        style={{ width: '100%', padding: '10px', background: 'var(--color-surface-2)', border: '1px solid var(--color-border)', color: 'var(--color-text)', borderRadius: '8px' }}
                      />
                      <a 
                        href="https://aistudio.google.com/app/apikey" 
                        target="_blank" 
                        rel="noopener noreferrer"
                        style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '0.7rem', color: 'var(--color-text-muted)', marginTop: '8px', textDecoration: 'none' }}
                      >
                        Ücretsiz API anahtarı al <ExternalLink size={12} />
                      </a>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </section>

          {/* İmaj Yükleme */}
          <section className="card">
            <h2 style={{ fontSize: '1rem', fontWeight: 600, marginBottom: '20px', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <ImageIcon size={18} style={{ opacity: 0.5 }} />
              Giriş Görselleri
            </h2>
            
            <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
              <ImageUpload 
                label="1. Müşteri El Fotoğrafı" 
                image={handImage} 
                onImageChange={setHandImage} 
                onRemove={() => setHandImage(null)} 
              />
              
              <ImageUpload 
                label="2. Hedef Tasarım Fotoğrafı" 
                image={designImage} 
                onImageChange={setDesignImage} 
                onRemove={() => setDesignImage(null)} 
              />
            </div>

            <div style={{ marginTop: '32px' }}>
              <Button
                variant="primary"
                onClick={handleGenerate}
                disabled={!handImage || !designImage || isGenerating}
                style={{ width: '100%' }}
                icon={isGenerating ? <Loader2 size={18} className="animate-spin" /> : <Sparkles size={18} />}
              >
                {isGenerating ? "İşleniyor..." : "Önizleme Oluştur"}
              </Button>
            </div>

            <AnimatePresence>
              {error && (
                <motion.div 
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  style={{ marginTop: '16px', padding: '12px', background: 'rgba(239, 68, 68, 0.1)', color: 'var(--color-danger)', borderRadius: '8px', fontSize: '0.8rem', display: 'flex', gap: '8px' }}
                >
                  <AlertCircle size={16} style={{ flexShrink: 0, marginTop: '2px' }} />
                  <p>{error}</p>
                </motion.div>
              )}
            </AnimatePresence>
          </section>
        </div>

        {/* Sağ Kolon: Çıktı */}
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <section className="card" style={{ height: '100%', minHeight: '500px', display: 'flex', flexDirection: 'column' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '20px' }}>
              <h2 style={{ fontSize: '1rem', fontWeight: 600 }}>Sonuç</h2>
              {resultImage && (
                <a 
                  href={resultImage} 
                  download="nail-art-preview.png"
                  style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.8rem', fontWeight: 600, color: 'var(--color-accent)', textDecoration: 'none' }}
                >
                  <Download size={16} />
                  İndir
                </a>
              )}
            </div>

            <div style={{ flex: 1, background: 'var(--color-surface-2)', borderRadius: '12px', border: '1px solid var(--color-border)', overflow: 'hidden', position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              {isGenerating ? (
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', color: 'var(--color-text-muted)', padding: '24px' }}>
                  <Loader2 size={40} className="animate-spin" style={{ marginBottom: '16px', opacity: 0.3 }} />
                  <p style={{ fontSize: '0.9rem', fontWeight: 500 }}>Görüntü işleniyor...</p>
                  <p style={{ fontSize: '0.75rem', marginTop: '8px', textAlign: 'center', maxWidth: '250px' }}>Bu işlem genellikle 10-20 saniye sürer. Lütfen bekleyin.</p>
                </div>
              ) : resultImage ? (
                <motion.img 
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  src={resultImage} 
                  alt="Yapay Zeka Tasarımı" 
                  style={{ width: '100%', height: '100%', objectFit: 'contain' }}
                />
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', color: 'var(--color-text-muted)', opacity: 0.5, textAlign: 'center', padding: '24px' }}>
                  <ImageIcon size={48} style={{ marginBottom: '12px' }} />
                  <p style={{ fontSize: '0.9rem', fontWeight: 500 }}>Önizleme burada görünecek</p>
                  <p style={{ fontSize: '0.75rem', marginTop: '4px' }}>Iki fotoğrafı yükleyin ve Oluştur butonuna basın</p>
                </div>
              )}
            </div>
          </section>
        </div>
      </div>
    </motion.div>
  );
}

function ImageUpload({ label, image, onImageChange, onRemove }: { 
  label: string, 
  image: File | null, 
  onImageChange: (file: File) => void, 
  onRemove: () => void 
}) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const previewUrl = useMemo(() => (image ? URL.createObjectURL(image) : null), [image]);

  useEffect(() => {
    return () => {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      onImageChange(e.target.files[0]);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
      <label style={{ fontSize: '0.8rem', fontWeight: 500, opacity: 0.8 }}>{label}</label>
      {image ? (
        <div style={{ position: 'relative', borderRadius: '12px', overflow: 'hidden', border: '1px solid var(--color-border)', background: 'var(--color-surface-2)', aspectRatio: '16/9', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <img src={previewUrl ?? undefined} alt={label} style={{ maxHeight: '100%', maxWidth: '100%', objectFit: 'contain' }} />
          <div style={{ position: 'absolute', inset: 0, background: 'rgba(0,0,0,0.4)', opacity: 0, transition: 'opacity 0.2s', display: 'flex', alignItems: 'center', justifyContent: 'center' }} onMouseEnter={(e) => e.currentTarget.style.opacity = '1'} onMouseLeave={(e) => e.currentTarget.style.opacity = '0'}>
            <button onClick={onRemove} style={{ padding: '8px 16px', background: 'white', border: 'none', borderRadius: '8px', fontSize: '0.8rem', fontWeight: 600, cursor: 'pointer' }}>
              Değiştir
            </button>
          </div>
        </div>
      ) : (
        <div 
          onClick={() => fileInputRef.current?.click()}
          style={{ border: '2px dashed var(--color-border)', borderRadius: '12px', padding: '32px', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', textAlign: 'center', cursor: 'pointer', transition: 'all 0.2s', aspectRatio: '16/9' }}
          onMouseEnter={(e) => { e.currentTarget.style.borderColor = 'var(--color-accent)'; e.currentTarget.style.background = 'var(--color-surface-2)'; }}
          onMouseLeave={(e) => { e.currentTarget.style.borderColor = 'var(--color-border)'; e.currentTarget.style.background = 'transparent'; }}
        >
          <Upload size={32} style={{ color: 'var(--color-text-muted)', marginBottom: '12px', opacity: 0.3 }} />
          <p style={{ fontSize: '0.8rem', fontWeight: 500, color: 'var(--color-text-muted)' }}>Yüklemek için tıklayın</p>
          <p style={{ fontSize: '0.7rem', color: 'var(--color-text-muted)', opacity: 0.5, marginTop: '4px' }}>PNG, JPG (En fazla 5MB)</p>
          <input 
            type="file" 
            ref={fileInputRef} 
            onChange={handleFileChange} 
            accept="image/*" 
            style={{ display: 'none' }} 
          />
        </div>
      )}
    </div>
  );
}
