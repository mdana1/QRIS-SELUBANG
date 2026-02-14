import React, { useState, useEffect, useRef } from 'react';
import { ArrowLeft, ScanLine, ChevronRight, X, Download, Share2, Loader2 } from 'lucide-react';
import Keypad from './components/Keypad';
import ImageEditor from './components/ImageEditor';
import { formatRupiah, generateDynamicQris, parseQris, QrisData } from './services/qrisUtils';
import QRCode from 'qrcode';
import jsQR from 'jsqr';
import html2canvas from 'html2canvas';

// Mock static QR for demo
const DEMO_STATIC_QR = "00020101021126670016ID.CO.SHOPEE.WWW011893600002007012827955204539953033605802ID5912GUNUNG HARTA6007GIANYAR63046168";

enum Tab {
  GENERATOR = 'GENERATOR',
  EDITOR = 'EDITOR'
}

enum Step {
  INPUT = 'INPUT',
  RESULT = 'RESULT'
}

// --- Components for Logos (Inline SVG for sharpness) ---
const QrisLogo = () => (
  <svg viewBox="0 0 160 60" className="h-8 w-auto" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M22.5 12C22.5 11.1716 23.1716 10.5 24 10.5H34.5C35.3284 10.5 36 11.1716 36 12V22.5C36 23.3284 35.3284 24 34.5 24H24C23.1716 24 22.5 23.3284 22.5 22.5V12Z" stroke="#231F20" strokeWidth="3"/>
    <path d="M22.5 34.5C22.5 33.6716 23.1716 33 24 33H34.5C35.3284 33 36 33.6716 36 34.5V45C36 45.8284 35.3284 46.5 34.5 46.5H24C23.1716 46.5 22.5 45.8284 22.5 45V34.5Z" stroke="#231F20" strokeWidth="3"/>
    <path d="M45 12C45 11.1716 45.6716 10.5 46.5 10.5H57C57.8284 10.5 58.5 11.1716 58.5 12V22.5C58.5 23.3284 57.8284 24 57 24H46.5C45.6716 24 45 23.3284 45 22.5V12Z" stroke="#231F20" strokeWidth="3"/>
    <path d="M11 5C11 1.68629 13.6863 -1 17 -1H64C67.3137 -1 70 1.68629 70 5V52C70 55.3137 67.3137 58 64 58H17C13.6863 58 11 55.3137 11 52V5Z" stroke="#231F20" strokeWidth="2.5"/>
    <path d="M46.5 34.5H57V45H46.5V34.5Z" fill="#ED1C24"/>
    <text x="75" y="38" fontFamily="Arial" fontWeight="bold" fontSize="36" fill="#231F20" letterSpacing="-1">RIS</text>
    <text x="76" y="52" fontFamily="Arial" fontSize="9" fill="#666">QR Code Standar Pembayaran Nasional</text>
  </svg>
);

const GpnLogo = () => (
    <svg viewBox="0 0 100 60" className="h-6 w-auto" xmlns="http://www.w3.org/2000/svg">
        <path d="M10 40 L25 10 L35 10 L45 40 L35 40 L32 30 L18 30 L15 40 Z M20 22 L30 22 L25 10 Z" fill="#DA251D" transform="skewX(-10)"/>
        <text x="50" y="38" fontFamily="Arial" fontWeight="bold" fontSize="34" fill="#006535" fontStyle="italic">GPN</text>
        <path d="M50 45 H90" stroke="#DA251D" strokeWidth="4" strokeLinecap="round" transform="skewX(-10)"/>
        <path d="M50 52 H90" stroke="#009A44" strokeWidth="4" strokeLinecap="round" transform="skewX(-10)"/>
    </svg>
);

const App: React.FC = () => {
  const [activeTab, setActiveTab] = useState<Tab>(Tab.GENERATOR);
  const [step, setStep] = useState<Step>(Step.INPUT);
  
  // Data State
  const [staticString, setStaticString] = useState<string>(DEMO_STATIC_QR);
  const [rawAmount, setRawAmount] = useState<string>('0');
  const [qrisData, setQrisData] = useState<QrisData | null>(null);
  const [generatedQrUrl, setGeneratedQrUrl] = useState<string | null>(null);
  
  // UI State
  const [isScanning, setIsScanning] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);
  
  const videoRef = useRef<HTMLVideoElement>(null);
  const scanIntervalRef = useRef<number | null>(null);
  const ticketRef = useRef<HTMLDivElement>(null);

  // Parsing effect
  useEffect(() => {
    if (staticString) {
      const data = parseQris(staticString);
      setQrisData(data);
    }
  }, [staticString]);

  // --- Scanner Logic ---
  useEffect(() => {
    let stream: MediaStream | null = null;

    const startCamera = async () => {
      if (isScanning && videoRef.current) {
        try {
          stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
          if (videoRef.current) {
            videoRef.current.srcObject = stream;
            videoRef.current.setAttribute("playsinline", "true");
            
            // Handle play promise to avoid interruption errors
            try {
              await videoRef.current.play();
              scanIntervalRef.current = window.setInterval(scanFrame, 300);
            } catch (playError) {
              console.warn("Video play was interrupted:", playError);
            }
          }
        } catch (err) {
          console.error("Error accessing camera:", err);
          alert("Tidak dapat mengakses kamera.");
          setIsScanning(false);
        }
      }
    };

    // Use a small timeout to ensure the video element is rendered if we just turned on isScanning
    const timeoutId = setTimeout(startCamera, 50);

    return () => {
      clearTimeout(timeoutId);
      if (stream) {
        stream.getTracks().forEach(track => track.stop());
      }
      if (scanIntervalRef.current) {
        clearInterval(scanIntervalRef.current);
        scanIntervalRef.current = null;
      }
    };
  }, [isScanning]);

  const scanFrame = () => {
      const video = videoRef.current;
      if (video && video.readyState === video.HAVE_ENOUGH_DATA) {
          const canvas = document.createElement('canvas');
          canvas.width = video.videoWidth;
          canvas.height = video.videoHeight;
          const ctx = canvas.getContext('2d');
          if (ctx) {
              ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
              const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
              const code = jsQR(imageData.data, imageData.width, imageData.height);
              if (code) {
                  setStaticString(code.data);
                  setIsScanning(false);
                  if (navigator.vibrate) navigator.vibrate(200);
              }
          }
      }
  };

  // --- Keypad Handlers ---
  const handleKeyPress = (key: string) => {
    setRawAmount((prev) => {
      if (prev === '0' && key !== '000') return key;
      if (prev === '0' && key === '000') return '0';
      if (prev.length > 12) return prev;
      return prev + key;
    });
  };

  const handleDelete = () => {
    setRawAmount((prev) => {
      if (prev.length <= 1) return '0';
      return prev.slice(0, -1);
    });
  };

  // --- Action Handlers ---
  const handleContinue = async () => {
    const amountVal = parseInt(rawAmount, 10);
    
    // Generate QR
    const dynamicString = generateDynamicQris(staticString, amountVal);
    try {
      const url = await QRCode.toDataURL(dynamicString, {
        width: 800, // High res
        margin: 1,
        color: { dark: '#000000', light: '#ffffff' },
      });
      setGeneratedQrUrl(url);
      setStep(Step.RESULT);
    } catch (err) {
      console.error(err);
    }
  };

  const handleReset = () => {
    setRawAmount('0');
    setGeneratedQrUrl(null);
    setStep(Step.INPUT);
  };

  const handleDownloadTicket = async () => {
    if (!ticketRef.current) return;
    
    setIsDownloading(true);
    try {
        await new Promise(r => setTimeout(r, 100));
        
        const canvas = await html2canvas(ticketRef.current, {
            scale: 2,
            backgroundColor: null,
            useCORS: true,
            logging: false,
        });

        const image = canvas.toDataURL("image/png");
        const link = document.createElement("a");
        const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
        link.href = image;
        link.download = `QRIS-${qrisData?.merchantName?.replace(/\s+/g, '_') || 'Merchant'}-${timestamp}.png`;
        link.click();
    } catch (error) {
        console.error("Download failed:", error);
        alert("Gagal mengunduh gambar. Silakan coba lagi.");
    } finally {
        setIsDownloading(false);
    }
  };

  // --- Sub-Renderers ---

  const renderInputStep = () => {
    const amountVal = parseInt(rawAmount, 10);
    const isReady = amountVal > 0;

    return (
      <div className="flex flex-col h-full bg-[#f8f9fa]">
        {/* Header */}
        <div className="bg-white px-4 py-4 flex items-center justify-between shadow-sm sticky top-0 z-10">
          <button className="p-2 -ml-2 text-black">
            <ArrowLeft className="w-6 h-6" />
          </button>
          <h1 className="text-lg font-bold text-black">Buat QR</h1>
          <button 
            className="p-2 -mr-2 text-gray-600"
            onClick={() => setIsScanning(true)}
          >
            <ScanLine className="w-6 h-6" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4">
          {/* Merchant Card */}
          <div className="bg-white rounded-2xl p-4 shadow-sm border border-gray-100 mb-6 flex items-center justify-between relative overflow-hidden">
             <div className="absolute left-0 top-0 bottom-0 w-1.5 bg-blue-500 rounded-l-2xl"></div>
             
             <div className="flex items-center gap-4 pl-2">
                 <div className="w-10 h-10 border-2 border-blue-500 rounded-lg flex items-center justify-center text-blue-500">
                    <ScanLine className="w-6 h-6" />
                 </div>
                 <div className="overflow-hidden">
                     <h3 className="font-bold text-gray-700 truncate max-w-[180px]">{qrisData?.merchantName || 'MERCHANT'}</h3>
                     <p className="text-sm text-blue-500 font-semibold truncate">
                         9360000200701282795
                     </p>
                 </div>
             </div>
             <ChevronRight className="text-gray-400 w-5 h-5" />
          </div>

          {/* Amount Input Display */}
          <div className="mb-2">
            <label className="block text-sm font-semibold text-gray-900 mb-2">Nominal Bayar</label>
            <div className="bg-white border border-gray-200 rounded-xl px-4 py-6 shadow-sm">
                <div className="text-3xl font-bold text-black w-full flex items-center">
                    {formatRupiah(amountVal)}
                </div>
                <div className="text-xs text-gray-400 mt-2">Maksimal Rp10.000.000</div>
            </div>
          </div>
        </div>

        {/* Bottom Section */}
        <div className="bg-white pb-6 pt-2 shadow-[0_-4px_20px_rgba(0,0,0,0.05)] rounded-t-3xl z-20">
             <div className="px-4 mb-4">
                 <button 
                    onClick={isReady ? handleContinue : undefined}
                    className={`w-full py-3.5 rounded-full font-bold text-base transition-colors ${
                        isReady 
                        ? 'bg-[#009ee2] text-white hover:bg-blue-600 shadow-lg shadow-blue-200' 
                        : 'bg-gray-200 text-gray-400 cursor-not-allowed'
                    }`}
                 >
                    Lanjutkan
                 </button>
             </div>

             <Keypad 
                onKeyPress={handleKeyPress}
                onDelete={handleDelete}
                onClear={() => setRawAmount('0')}
                onDone={handleContinue}
             />
        </div>
      </div>
    );
  };

  const renderResultStep = () => {
    return (
      <div className="flex flex-col h-full bg-[#f8f9fa]">
        {/* Header */}
        <div className="bg-white px-4 py-4 flex items-center justify-between shadow-sm sticky top-0 z-10">
          <button className="p-2 -ml-2 text-black" onClick={() => setStep(Step.INPUT)}>
            <ArrowLeft className="w-6 h-6" />
          </button>
          <h1 className="text-lg font-bold text-black">QRIS</h1>
          <button 
            className="p-2 -mr-2 text-blue-600 transition-opacity hover:opacity-70 disabled:opacity-50" 
            onClick={handleDownloadTicket}
            disabled={isDownloading}
          >
            {isDownloading ? <Loader2 className="w-6 h-6 animate-spin" /> : <Download className="w-6 h-6" />}
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 flex flex-col items-center pt-6">
            <p className="text-gray-600 text-sm mb-5 font-medium">
                Tunjukkan QR untuk menerima pembayaran
            </p>

            <div ref={ticketRef} className="bg-transparent w-full"> 
                <div className="bg-white w-full rounded-b-xl shadow-lg relative filter drop-shadow-sm">
                    <div 
                        className="absolute -top-3 left-0 right-0 h-4 bg-white"
                        style={{
                            maskImage: 'radial-gradient(circle at bottom, transparent 6px, black 6.5px)',
                            WebkitMaskImage: 'radial-gradient(circle at bottom, transparent 6px, black 6.5px)',
                            maskSize: '16px 100%',
                            WebkitMaskSize: '16px 100%',
                            maskPosition: 'bottom',
                            WebkitMaskPosition: 'bottom',
                            maskRepeat: 'repeat-x',
                            WebkitMaskRepeat: 'repeat-x',
                        }}
                    ></div>

                    <div className="p-6 pt-6 relative z-20">
                        <div className="flex justify-between items-center mb-6"> 
                            <span className="text-gray-900 font-bold text-sm">Nominal</span>
                            <span className="text-blue-600 font-bold text-xl tracking-tight">{formatRupiah(parseInt(rawAmount, 10))}</span>
                        </div>

                        <div className="relative h-1 w-full mb-6">
                            <div className="absolute inset-0 border-t-2 border-dashed border-gray-200"></div>
                            <div className="absolute -left-8 -top-3 w-6 h-6 bg-[#f8f9fa] rounded-full"></div>
                            <div className="absolute -right-8 -top-3 w-6 h-6 bg-[#f8f9fa] rounded-full"></div>
                        </div>

                        <div className="flex justify-between items-center mb-6 px-1">
                            <QrisLogo />
                            <GpnLogo />
                        </div>

                        <div className="text-center mb-6">
                            <h2 className="font-bold text-xl text-gray-900 uppercase leading-tight mb-1">{qrisData?.merchantName}</h2>
                        </div>

                        <div className="relative flex justify-center items-center py-2 mb-6">
                            <div className="absolute left-0 top-0 bottom-0 w-8 bg-red-600" 
                                style={{ 
                                    clipPath: 'polygon(0 0, 100% 50%, 0 100%)',
                                    left: '-10px' 
                                }}>
                            </div>

                            <div className="z-10 bg-white p-1">
                                {generatedQrUrl && (
                                    <img src={generatedQrUrl} alt="QRIS" className="w-56 h-56 mix-blend-multiply" />
                                )}
                            </div>

                            <div className="absolute right-0 bottom-0 w-16 h-16 bg-red-600"
                                style={{ 
                                    clipPath: 'polygon(100% 0, 100% 100%, 0 100%)',
                                    right: '-10px',
                                    bottom: '-10px'
                                }}>
                            </div>
                        </div>

                        <div className="text-[10px] text-gray-500 text-left font-mono">
                            Dicetak Oleh: {qrisData?.merchantName?.substring(0,8) || '93600002'}...
                        </div>
                    </div>
                </div>
            </div>
        </div>

        <div className="p-4 bg-white border-t border-gray-200 mt-auto">
            <button 
                onClick={handleReset}
                className="w-full bg-[#009ee2] text-white font-bold py-3.5 rounded-full hover:bg-blue-600 transition-colors shadow-lg shadow-blue-200"
            >
                Buat QR Baru
            </button>
        </div>
      </div>
    );
  };

  const renderGenerator = () => {
      if (isScanning) {
        return (
            <div className="fixed inset-0 z-50 bg-black bg-opacity-95 flex flex-col items-center justify-center text-white">
                <button onClick={() => setIsScanning(false)} className="absolute top-6 right-6 p-2 bg-gray-800 rounded-full">
                    <X className="w-6 h-6" />
                </button>
                <div className="relative w-72 h-72 border-2 border-blue-500 rounded-2xl overflow-hidden mb-8 shadow-[0_0_30px_rgba(59,130,246,0.5)]">
                    <video ref={videoRef} className="w-full h-full object-cover" muted></video>
                    <div className="absolute inset-0 border-2 border-white opacity-30 animate-pulse"></div>
                    <div className="absolute top-1/2 left-0 right-0 h-0.5 bg-red-500 opacity-60"></div>
                </div>
                <h2 className="text-xl font-bold mb-2">Scan QRIS</h2>
                <p className="text-gray-400 text-center max-w-xs px-4">
                    Arahkan kamera ke kode QRIS statis merchant Anda.
                </p>
            </div>
        );
      }

      return step === Step.INPUT ? renderInputStep() : renderResultStep();
  };

  return (
    <div className="max-w-md mx-auto h-screen bg-gray-50 shadow-2xl overflow-hidden flex flex-col relative font-sans">
      <div className="flex-1 h-full overflow-hidden">
        {activeTab === Tab.GENERATOR ? renderGenerator() : <ImageEditor />}
      </div>

      {step === Step.INPUT && (
        <div className="bg-white border-t border-gray-200 flex justify-around py-3">
             <button 
                onClick={() => setActiveTab(Tab.GENERATOR)}
                className={`flex flex-col items-center text-xs font-medium ${activeTab === Tab.GENERATOR ? 'text-blue-600' : 'text-gray-400'}`}
             >
                <ScanLine className="w-6 h-6 mb-1" />
                Generator
             </button>
             <button 
                onClick={() => setActiveTab(Tab.EDITOR)}
                className={`flex flex-col items-center text-xs font-medium ${activeTab === Tab.EDITOR ? 'text-purple-600' : 'text-gray-400'}`}
             >
                <ImageEditorIcon />
                AI Editor
             </button>
        </div>
      )}
    </div>
  );
};

const ImageEditorIcon = () => (
    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="mb-1"><path d="M12 19l7-7 3 3-7 7-3-3z"></path><path d="M18 13l-1.5-7.5L2 2l3.5 14.5L13 18l5-5z"></path><path d="M2 2l7.586 7.586"></path><circle cx="11" cy="11" r="2"></circle></svg>
);

export default App;