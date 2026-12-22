
import React, { useState, useCallback, useMemo, useEffect, useRef } from 'react';
import { TabType, CheckboxOption, TextPosition } from './types';
import { generateOrEditImage } from './services/geminiService';
import ImagePreview from './components/ImagePreview';
import CheckboxItem from './components/CheckboxItem';
import ThemeSelector from './components/ThemeSelector';
import Accordion from './components/Accordion';
import ImageModal from './components/ImageModal';
import { themes, applyTheme, Theme, applyCustomBackgroundTheme } from './themes';
import ResultCard from './components/ResultCard';
import LoadingOverlay from './components/LoadingOverlay';
import TextPositionSelector from './components/TextPositionSelector';

export type ProductSettings = {
    noLabel: boolean;
    fullBottle: boolean;
    enhanceLabel: boolean;
    glassBottle: boolean;
    opaqueIngredients: boolean;
    capacity?: '200ml' | '500ml' | '800ml' | null;
};

export type ImageFile = { 
    id: number; 
    file: File;
    settings: ProductSettings;
};

const CUSTOM_PROMPT_OPTIONS: CheckboxOption[] = [
    { id: 'high-quality', label: 'Ảnh chất lượng 4K', value: 'high-quality photograph, 4K resolution' },
    { id: 'auto-align-ref', label: 'Sắp đặt theo mẫu & Xóa SP gốc', value: 'Bắt Buộc AI tự động sử dụng sản phẩm tải lên để đưa vào bối cảnh và sắp đặt tương tự như ảnh tham khảo ((xóa bỏ sản phẩm trong ảnh tham khảo))' },
    { id: 'pro-arrangement', label: 'Sắp đặt sản phẩm tinh tế', value: 'Sắp đặt sản phẩm một cách tinh tế và chuyên nghiệp để tạo ra một bức ảnh chụp quảng cáo chuyên nghiệp, đẳng cấp' },
    { id: 'changePose', label: 'Giữ lại khuôn mặt, thay đổi tư thế mẫu', value: 'Giữ lại khuôn mặt của người mẫu nhưng thay đổi tư thế' },
    { id: 'changeDecoration', label: 'Giữ nguyên mô tả, thay đổi trang trí', value: 'Giữ nguyên mô tả, thay đổi cách trang trí' },
    { id: 'swapPositions', label: 'Hoán đổi vị trí sản phẩm', value: 'hoán đổi vị trí sản phẩm' },
    { id: 'model-holds-products', label: 'Người mẫu cầm sản phẩm', value: 'bắt buộc AI thực hiện việc người mẫu cầm toàn bộ ảnh sản phẩm tải lên trên tay' },
    { id: 'smaller-product', label: 'Sản phẩm nhỏ hơn mặt mẫu', value: 'Sản phẩm nhỏ hơn mặt người mẫu là yêu cầu bắt buộc sản phẩm tải lên khi đưa vào ảnh có người mẫu thì tỉ lệ sản phẩm sẽ tuyệt đối nhỏ hơn khuôn mặt của người mẫu' },
    { id: 'natural-light', label: 'Ánh sáng tự nhiên', value: 'Ánh sáng tự nhiên' },
    { id: 'subtle-creative', label: 'Sáng tạo tinh tế', value: 'Sáng tạo tinh tế' },
];

const PRESET_PROMPTS = [
  "Pink Pomelo with green peel, Pomelo flower and avocado",
  "Quả argan, hạt argan và hoa lá cây argan",
  "Quả olive, lát olive, hoa lá cây olive",
  "Lá trà và hoa trà xanh tươi",
  "Bục trưng bày tối giản (Minimalist podium)",
  "Bàn gỗ tự nhiên with ánh nắng (Natural wood table with sunlight)",
  "Nền nước xanh mát (Fresh water background)",
  "Hoa và lụa mềm mại (Flowers and soft silk)",
  "Khu rừng nhiệt dới (Tropical rainforest)",
  "Phòng khách hiện đại (Modern living room)",
  "Bối cảnh spa thư giãn (Relaxing spa setting)"
];

const SHOT_TYPES = [
  "Chụp chính diện (Front view)",
  "Chụp từ trên xuống (Flat lay)",
  "Góc chụp sáng tạo (Creative angle)",
  "Chụp cận cảnh (Close up)",
  "Góc nghiêng 45 độ (45 degree angle)",
  "Chụp chân dung bán thân",
  "Chụp chân dung toàn thân",
  "Chụp ảnh sản phẩm",
  "Chụp góc rộng"
];

const MODEL_OPTIONS = [
    "Nữ Việt Nam với mái tóc dày đen mượt óng ả",
    "Nữ Việt Nam với làn da sáng, trắng hồng",
    "Nữ Châu Á 25 tuổi",
    "Người mẫu Tây sang trọng",
    "Người mẫu nam lịch lãm"
];

const SMILE_OPTIONS = [
    "Tự nhiên",
    "Cười tươi",
    "Quyến rũ",
    "Nghiêm túc",
    "Mỉm cười nhẹ"
];

const OUTFIT_OPTIONS = [
    "Trang phục truyền thống Việt Nam",
    "Trang phục váy đi biển",
    "Trang phục váy hiện đại",
    "Trang phục lôi cuốn, quyễ rũ",
    "Trang phục thể thao",
    "Váy dạ hội đỏ",
    "Vest đen thanh lịch"
];

const BACKGROUND_OPTIONS = [
    "Bối cảnh trong nhà",
    "Bối cảnh trong phòng tắm sang trọng",
    "Bối cảnh khu resort, khách sạn 5 sao",
    "Bối cảnh trong studio",
    "Trên bàn gỗ",
    "Bãi biển",
    "Khu rừng xanh mướt"
];

const applyTransformations = (
  base64: string,
  { rotation, brightness, contrast }: { rotation: number; brightness: number; contrast: number }
): Promise<string> => {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        return reject(new Error('Could not get canvas context'));
      }
      const w = img.width;
      const h = img.height;
      const canvasWidth = rotation === 90 || rotation === 270 ? h : w;
      const canvasHeight = rotation === 90 || rotation === 270 ? w : h;
      canvas.width = canvasWidth;
      canvas.height = canvasHeight;
      ctx.filter = `brightness(${brightness}%) contrast(${contrast}%)`;
      ctx.translate(canvasWidth / 2, canvasHeight / 2);
      ctx.rotate((rotation * Math.PI) / 180);
      ctx.drawImage(img, -w / 2, -h / 2);
      resolve(canvas.toDataURL('image/png'));
    };
    img.onerror = (err) => reject(err);
    img.src = base64;
  });
};

const initialFormState = {
    productImages: [] as ImageFile[],
    referenceImage: null as File | null,
    imageToEdit: null as File | null,
    editingImageBase64: null as string | null,
    editImageSettings: {
        noLabel: false,
        fullBottle: false,
        enhanceLabel: false,
        glassBottle: false,
        opaqueIngredients: false,
        capacity: null
    } as ProductSettings,
    model: '',
    smileType: 'Tự nhiên',
    outfit: '',
    background: '',
    shotType: '',
    presetPrompt: '',
    useBackgroundColor: false,
    backgroundColor: '#ffffff',
    customPrompts: [] as string[],
    customTextPrompt: '',
    outputCount: '1',
    aspectRatio: '1:1',
    mainTitle: '',
    subTitle: '',
    typographyStyle: '',
    typographyRefImage: null as File | null,
    textPosition: 'center' as TextPosition,
};

const getPositionPrompt = (pos: TextPosition) => {
    switch(pos) {
        case 'top-left': return 'góc trên cùng bên trái (Top-Left)';
        case 'top-center': return 'chính giữa phía trên (Top-Center)';
        case 'top-right': return 'góc trên cùng bên phải (Top-Right)';
        case 'center-left': return 'chính giữa bên trái (Center-Left)';
        case 'center': return 'chính giữa trung tâm ảnh (Center)';
        case 'center-right': return 'chính giữa bên phải (Center-Right)';
        case 'bottom-left': return 'góc dưới cùng bên trái (Bottom-Left)';
        case 'bottom-center': return 'chính giữa phía dưới (Bottom-Center)';
        case 'bottom-right': return 'góc dưới cùng bên phải (Bottom-Right)';
        default: return 'chính giữa';
    }
};

const App: React.FC = () => {
    const [activeTab, setActiveTab] = useState<TabType>('newImage');
    const [isLoading, setIsLoading] = useState(false);
    const [loadingMessage, setLoadingMessage] = useState('');
    const [error, setError] = useState<string | null>(null);

    const [productImages, setProductImages] = useState<ImageFile[]>(initialFormState.productImages);
    const [referenceImage, setReferenceImage] = useState<File | null>(initialFormState.referenceImage);
    const [generatedImages, setGeneratedImages] = useState<string[]>([]);
    
    const [imageToEdit, setImageToEdit] = useState<File | null>(initialFormState.imageToEdit);
    const [editingImageBase64, setEditingImageBase64] = useState<string | null>(initialFormState.editingImageBase64);
    const [editImageSettings, setEditImageSettings] = useState<ProductSettings>(initialFormState.editImageSettings);
    const [lastGeneratedImages, setLastGeneratedImages] = useState<string[]>([]);
    const [editTabGeneratedImages, setEditTabGeneratedImages] = useState<string[]>([]);

    const [rotation, setRotation] = useState(0);
    const [brightness, setBrightness] = useState(100);
    const [contrast, setContrast] = useState(100);

    const [model, setModel] = useState(initialFormState.model);
    const [smileType, setSmileType] = useState(initialFormState.smileType);
    const [outfit, setOutfit] = useState(initialFormState.outfit);
    const [background, setBackground] = useState(initialFormState.background);
    const [shotType, setShotType] = useState(initialFormState.shotType);
    const [presetPrompt, setPresetPrompt] = useState(initialFormState.presetPrompt);
    const [useBackgroundColor, setUseBackgroundColor] = useState(initialFormState.useBackgroundColor);
    const [backgroundColor, setBackgroundColor] = useState(initialFormState.backgroundColor);
    const [customPrompts, setCustomPrompts] = useState<string[]>(initialFormState.customPrompts);
    const [customTextPrompt, setCustomTextPrompt] = useState(initialFormState.customTextPrompt);
    const [outputCount, setOutputCount] = useState(initialFormState.outputCount);
    const [aspectRatio, setAspectRatio] = useState(initialFormState.aspectRatio);
    const [mainTitle, setMainTitle] = useState(initialFormState.mainTitle);
    const [subTitle, setSubTitle] = useState(initialFormState.subTitle);
    const [typographyStyle, setTypographyStyle] = useState(initialFormState.typographyStyle);
    const [typographyRefImage, setTypographyRefImage] = useState<File | null>(initialFormState.typographyRefImage);
    const [textPosition, setTextPosition] = useState<TextPosition>(initialFormState.textPosition);
    
    const [currentThemeName, setCurrentThemeName] = useState('Slate (Dark)');
    const [customBg, setCustomBg] = useState<string | null>(null);
    const [modalImage, setModalImage] = useState<string | null>(null);
    
    const resultsAccordionRef = useRef<HTMLDivElement>(null);
    const isModalOpen = useRef(false);

    useEffect(() => {
        isModalOpen.current = !!modalImage;
    }, [modalImage]);

    useEffect(() => {
        const savedThemeName = localStorage.getItem('app-theme') || 'Slate (Dark)';
        const savedTheme = themes.find(t => t.name === savedThemeName) || themes.find(t => t.name === 'Slate (Dark)') || themes[0];
        setCurrentThemeName(savedTheme.name);
        applyTheme(savedTheme);
        const savedCustomBg = localStorage.getItem('custom-bg-color');
        if (savedCustomBg) {
            applyCustomBackgroundTheme(savedCustomBg);
            setCustomBg(savedCustomBg);
            setBackgroundColor(savedCustomBg);
        }
    }, []);
    
    const handleResetForm = useCallback(() => {
        setProductImages(initialFormState.productImages);
        setReferenceImage(initialFormState.referenceImage);
        setImageToEdit(initialFormState.imageToEdit);
        setEditingImageBase64(initialFormState.editingImageBase64);
        setEditImageSettings(initialFormState.editImageSettings);
        setModel(initialFormState.model);
        setSmileType(initialFormState.smileType);
        setOutfit(initialFormState.outfit);
        setBackground(initialFormState.background);
        setShotType(initialFormState.shotType);
        setPresetPrompt(initialFormState.presetPrompt);
        setUseBackgroundColor(initialFormState.useBackgroundColor);
        setBackgroundColor(initialFormState.backgroundColor);
        setCustomPrompts(initialFormState.customPrompts);
        setCustomTextPrompt(initialFormState.customTextPrompt);
        setOutputCount(initialFormState.outputCount);
        setAspectRatio(initialFormState.aspectRatio);
        setMainTitle(initialFormState.mainTitle);
        setSubTitle(initialFormState.subTitle);
        setTypographyStyle(initialFormState.typographyStyle);
        setTypographyRefImage(initialFormState.typographyRefImage);
        setTextPosition(initialFormState.textPosition);
        setGeneratedImages([]);
        setEditTabGeneratedImages([]);
        setError(null);
    }, []);

    const handleChangeTheme = (theme: Theme) => {
        applyTheme(theme);
        setCurrentThemeName(theme.name);
        localStorage.setItem('app-theme', theme.name);
        setCustomBg(null);
        localStorage.removeItem('custom-bg-color');
    };

    const handleCustomBgChange = (color: string) => {
        setCustomBg(color);
        localStorage.setItem('custom-bg-color', color);
        applyCustomBackgroundTheme(color);
        setBackgroundColor(color);
    };

    const handleResetAdjustments = useCallback(() => {
        setRotation(0);
        setBrightness(100);
        setContrast(100);
    }, []);
    
    useEffect(() => {
        if(imageToEdit) {
            handleResetAdjustments();
            setEditTabGeneratedImages([]);
            const reader = new FileReader();
            reader.onloadend = () => {
                setEditingImageBase64(reader.result as string);
            };
            reader.readAsDataURL(imageToEdit);
        }
    }, [imageToEdit, handleResetAdjustments]);
    

    const handleCustomPromptChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const { value, checked } = e.target;
        setCustomPrompts(prev =>
            checked ? [...prev, value] : prev.filter(p => p !== value)
        );
    };

    const clearEditImage = useCallback(() => {
        setImageToEdit(null);
        setEditingImageBase64(null);
        setEditTabGeneratedImages([]);
        setEditImageSettings(initialFormState.editImageSettings);
        handleResetAdjustments();
    }, [handleResetAdjustments]);

    const handleSelectImageForEditing = useCallback((base64Image: string) => {
        setActiveTab('editImage');
        const dataUrl = `data:image/png;base64,${base64Image}`;
        setEditingImageBase64(dataUrl);
        setImageToEdit(null);
        setEditTabGeneratedImages([]);
        setEditImageSettings(initialFormState.editImageSettings);
        handleResetAdjustments();
        window.scrollTo({ top: 0, behavior: 'smooth' });
    }, [handleResetAdjustments]);

    const buildPrompt = useCallback(() => {
        let fullPrompt = '';
        if (activeTab === 'newImage') {
            if (productImages.length > 0) {
                if (referenceImage) {
                    fullPrompt = `CHỈ THỊ CỐT LÕI (STYLE TRANSFER): Phân tích sâu sắc phong cách thị giác, ánh sáng, bố cục và tông màu của 'Ảnh tham khảo'. Tạo ra ảnh mới chứa các 'Ảnh sản phẩm' đã tải lên nhưng mang CHÍNH XÁC phong cách nghệ thuật của 'Ảnh tham khảo'. Tỉ lệ khung hình ${aspectRatio}.`;
                } else {
                    fullPrompt = `Tạo một bức ảnh quảng cáo chuyên nghiệp cho sản phẩm đã cho with tỉ lệ khung hình ${aspectRatio}.`;
                }
            } else {
                fullPrompt = `Tạo một bức ảnh chuyên nghiệp, chất lượng cao with tỉ lệ khung hình ${aspectRatio} dựa trên mô tả sau:`;
            }
        } else {
            fullPrompt = `Sử dụng ảnh gốc đã cung cấp và chỉnh sửa nó theo các tùy chọn sau with tỉ lệ khung hình ${aspectRatio}. `;
            const s = editImageSettings;
            if (s.noLabel || s.fullBottle || s.enhanceLabel || s.glassBottle || s.capacity || s.opaqueIngredients) {
                fullPrompt += ` Yêu cầu cụ thể cho ảnh đang sửa:`;
                if (s.noLabel) fullPrompt += ` Sản phẩm trong ảnh này không có tem nhãn.`;
                if (s.enhanceLabel) fullPrompt += ` Bắt buộc AI nhận diện chữ viết rõ ràng các ký tự và làm sắc nét hơn ((đặc biệt là chữ Việt Nam phải đầy đủ dấu)) trên tem nhãn.`;
                if (s.glassBottle) fullPrompt += ` Đây là chai thủy tinh trong suốt, hãy tạo bóng đổ và phản chiếu.`;
                if (s.fullBottle) fullPrompt += ` Chai phải đầy ắp nguyên liệu, không có khoảng trống.`;
                if (s.opaqueIngredients) fullPrompt += ` BẮT BUỘC: Nguyên liệu bên trong sản phẩm phải ở dạng đục (opaque), không trong suốt và không nhìn xuyên qua được.`;
                if (s.capacity) fullPrompt += ` Bắt buộc AI nhận diện dung tích sản phẩm (${s.capacity}) để đưa ra kích thước tỉ lệ sản phẩm đúng thực tế so với bối cảnh xung quanh.`;
            }
        }
        
        if (activeTab === 'newImage' && productImages.length > 0) {
            fullPrompt += ` Yêu cầu bắt buộc: Phải hiển thị chính xác ${productImages.length} sản phẩm trong ảnh kết quả.`;
            productImages.forEach((img, idx) => {
                const s = img.settings;
                if (s.noLabel || s.fullBottle || s.enhanceLabel || s.glassBottle || s.capacity || s.opaqueIngredients) {
                    fullPrompt += ` Đối với sản phẩm thứ ${idx + 1}:`;
                    if (s.noLabel) fullPrompt += ` Sản phẩm này không có tem nhãn.`;
                    if (s.enhanceLabel) fullPrompt += ` Bắt buộc AI nhận diện chữ viết rõ ràng các ký tự và làm sắc nét hơn ((đặc biệt là chữ Việt Nam phải đầy đủ dấu)) trên tem nhãn.`;
                    if (s.glassBottle) fullPrompt += ` Đây là chai thủy tinh trong suốt.`;
                    if (s.fullBottle) fullPrompt += ` BẮT BUỘC TUYỆT ĐỐI: Chai này phải đầy nguyên liệu.`;
                    if (s.opaqueIngredients) fullPrompt += ` BẮT BUỘC: Nguyên liệu bên trong sản phẩm này phải ở dạng đục (opaque), không trong suốt.`;
                    if (s.capacity) fullPrompt += ` Bắt buộc AI nhận diện dung tích sản phẩm (${s.capacity}) để đưa ra kích thước tỉ lệ sản phẩm đúng thực tế so with bối cảnh xung quanh.`;
                }
            });
        }

        if (presetPrompt) { fullPrompt += ` Style trang trí: "${presetPrompt}".`; }
        if (useBackgroundColor) { fullPrompt += ` with phông nền màu đơn sắc có mã màu HEX là ${backgroundColor}.`; }
        else if (background) { fullPrompt += ` Bối cảnh là ${background.toLowerCase()}.`; }
        if (model) { 
            fullPrompt += ` Hình ảnh phải có một ${model}`;
            if (smileType) fullPrompt += ` đang ${smileType}`;
        }
        if (outfit) { fullPrompt += ` mặc ${outfit}`; }
        if (model || outfit) { fullPrompt += ` tương tác with sản phẩm một cách chuyên nghiệp.`; }
        if (shotType) { fullPrompt += ` Hình ảnh là một ${shotType}.`; }
        if (customPrompts.length > 0) { fullPrompt += ` Yêu cầu bắt buộc khác: ${customPrompts.join(', ')}.`; }
        if (customTextPrompt) { fullPrompt += ` ${customTextPrompt}`; }
        
        if (mainTitle || subTitle) {
            fullPrompt += ` YÊU CẦU VỀ VĂN BẢN (TEXT OVERLAY): Hãy thêm văn bản vào ảnh kết quả.`;
            if (mainTitle) fullPrompt += ` Tiêu đề chính: "${mainTitle}".`;
            if (subTitle) fullPrompt += ` Tiêu đề phụ: "${subTitle}".`;
            if (typographyStyle) fullPrompt += ` Phong cách thiết kế chữ: ${typographyStyle}.`;
            if (typographyRefImage) {
                fullPrompt += ` BẮT BUỘC: AI nhận diện và học theo mẫu font chữ, kiểu chữ đồ họa, hiệu ứng 3D, màu sắc từ 'Ảnh mẫu chữ' đã tải lên để áp dụng chính xác phong cách đó vào văn bản kết quả.`;
            }
            const posDescription = getPositionPrompt(textPosition);
            fullPrompt += ` VỊ TRÍ VĂN BẢN: Đặt nội dung chữ tại vị trí ${posDescription}.`;
        }
        fullPrompt += ` Quan trọng: giữ nguyên tên thương hiệu và logo trên sản phẩm.`;
        return fullPrompt;
    }, [activeTab, productImages, referenceImage, aspectRatio, presetPrompt, useBackgroundColor, backgroundColor, background, model, smileType, outfit, shotType, customPrompts, customTextPrompt, mainTitle, subTitle, typographyStyle, typographyRefImage, textPosition, editImageSettings]);

    const handleGenerate = useCallback(async () => {
        if (activeTab === 'newImage' && !isModalOpen.current) {
            resultsAccordionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
        setError(null);
        if (activeTab === 'newImage') setGeneratedImages([]);
        else if (activeTab === 'editImage') setEditTabGeneratedImages([]);
        
        const sourceImages: File[] = [];
        if (activeTab === 'newImage') {
            if (productImages.length === 0) {
                const allPrompts = [customTextPrompt, presetPrompt, model, background, shotType, outfit, mainTitle, subTitle, ...customPrompts].filter(Boolean);
                if (allPrompts.length === 0) {
                    setError("Vui lòng nhập mô tả hoặc chọn ít nhất một tùy chọn.");
                    return;
                }
                if (typographyRefImage) sourceImages.push(typographyRefImage);
            } else {
                sourceImages.push(...productImages.map(pf => pf.file));
                if (referenceImage) sourceImages.push(referenceImage);
                if (typographyRefImage) sourceImages.push(typographyRefImage);
            }
        } else {
            if (!imageToEdit && !editingImageBase64) {
                 setError("Vui lòng tải lên hoặc chọn ảnh để chỉnh sửa.");
                return;
            }
            if (imageToEdit) {
                 sourceImages.push(imageToEdit);
            } else if (editingImageBase64) {
                let imageToProcess = editingImageBase64;
                const needsTransform = rotation !== 0 || brightness !== 100 || contrast !== 100;
                if (needsTransform) {
                  setLoadingMessage('Đang áp dụng hiệu chỉnh...');
                  try {
                    imageToProcess = await applyTransformations(editingImageBase64, { rotation, brightness, contrast });
                  } catch (e) {
                    setError('Không thể áp dụng hiệu chỉnh ảnh.');
                    setIsLoading(false);
                    return;
                  }
                }
                const response = await fetch(imageToProcess);
                const blob = await response.blob();
                const file = new File([blob], "editing-image.png", { type: blob.type });
                sourceImages.push(file);
            }
            if (typographyRefImage) sourceImages.push(typographyRefImage);
        }
        
        setIsLoading(true);
        const basePrompt = buildPrompt();
        const count = parseInt(outputCount, 10);
        const results: string[] = [];
        try {
            for (let i = 0; i < count; i++) {
                setLoadingMessage(`Đang tạo ảnh ${i + 1} / ${count}...`);
                const variedPrompt = count > 1 ? `${basePrompt} (Biến thể ${i + 1})` : basePrompt;
                const result = await generateOrEditImage(variedPrompt, sourceImages, aspectRatio);
                results.push(result);
                if (activeTab === 'newImage') setGeneratedImages([...results]);
                else if (activeTab === 'editImage') setEditTabGeneratedImages([...results]);
            }
            setLastGeneratedImages(results);
        } catch (err: any) {
            setError(err.message || "Đã xảy ra lỗi.");
        } finally {
            setIsLoading(false);
            setLoadingMessage('');
        }
    }, [activeTab, productImages, referenceImage, imageToEdit, editingImageBase64, buildPrompt, outputCount, rotation, brightness, contrast, customTextPrompt, presetPrompt, model, background, shotType, outfit, customPrompts, mainTitle, subTitle, aspectRatio, typographyRefImage]);
    
    const handleUpscaleImage = useCallback(async (base64ToUpscale: string) => {
        if (!base64ToUpscale) return;
        setError(null);
        setIsLoading(true);
        setLoadingMessage('Đang nâng cấp ảnh lên 8K...');
        const dataUrl = `data:image/png;base64,${base64ToUpscale}`;
        try {
            const response = await fetch(dataUrl);
            const blob = await response.blob();
            const file = new File([blob], "upscaling-image.png", { type: 'image/png' });
            const upscalePrompt = 'Chỉnh sửa ảnh gốc, nâng cấp thành ảnh chất lượng siêu thực, vô cùng chi tiết, độ phân giải 8K.';
            const result = await generateOrEditImage(upscalePrompt, [file], aspectRatio);
            if (activeTab === 'newImage') {
                setGeneratedImages(prev => prev.map(img => img === base64ToUpscale ? result : img));
            } else {
                setEditTabGeneratedImages(prev => prev.map(img => img === base64ToUpscale ? result : img));
            }
            if (isModalOpen.current) {
                setModalImage(`data:image/png;base64,${result}`);
            }
        } catch (err: any) {
            setError(err.message);
        } finally {
            setIsLoading(false);
            setLoadingMessage('');
        }
    }, [activeTab, aspectRatio]);

    const updateProductSettings = (id: number, key: keyof ProductSettings, value?: any) => {
        setProductImages(prev => prev.map(img => 
            img.id === id ? { ...img, settings: { ...img.settings, [key]: value !== undefined ? value : !img.settings[key as keyof Omit<ProductSettings, 'capacity'>] } } : img
        ));
    };

    const handleProductImageUpload = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.files) {
            const files = Array.from(e.target.files) as File[];
            const newImages: ImageFile[] = files.map(file => ({
                id: Date.now() + Math.random(),
                file: file,
                settings: {
                    noLabel: false,
                    fullBottle: false,
                    enhanceLabel: false,
                    glassBottle: false,
                    opaqueIngredients: false,
                    capacity: null
                }
            }));
            setProductImages(prev => [...prev, ...newImages]);
            e.target.value = '';
        }
    }, []);

    const updateEditSettings = (key: keyof ProductSettings, value?: any) => {
        setEditImageSettings(prev => ({ ...prev, [key]: value !== undefined ? value : !prev[key as keyof Omit<ProductSettings, 'capacity'>] }));
    };

    const handleRemoveProductImage = (id: number) => {
        setProductImages(prev => prev.filter(p => p.id !== id));
    };

    const handleEditResult = useCallback((base64Image: string) => {
        if (base64Image) {
            setModalImage(null);
            handleSelectImageForEditing(base64Image);
        }
    }, [handleSelectImageForEditing]);

    return (
        <div className="min-h-screen bg-[var(--background-content)] text-[var(--text-primary)] font-sans transition-colors duration-200">
            <ThemeSelector themes={themes} currentThemeName={currentThemeName} onChangeTheme={handleChangeTheme} customBg={customBg} onCustomBgChange={handleCustomBgChange} />
            <div className="max-w-7xl mx-auto p-4 lg:p-8">
                <header className="mb-8 text-center pt-8">
                    <h1 className="text-4xl lg:text-5xl font-extrabold text-transparent bg-clip-text bg-gradient-to-r from-[var(--primary-600)] to-[var(--primary-400)] mb-2">ADP Tạo Ảnh Quảng cáo</h1>
                    <p className="text-[var(--text-secondary)] font-medium">Phiên bản chuyên nghiệp 18.12.2025</p>
                </header>

                <div className="flex justify-center mb-8 bg-slate-900/40 backdrop-blur-md p-1 rounded-2xl border border-white/10 inline-flex mx-auto block w-fit">
                    <button className={`px-8 py-2.5 rounded-xl font-bold transition-all ${activeTab === 'newImage' ? 'bg-[var(--primary-600)] text-white shadow-lg' : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'}`} onClick={() => setActiveTab('newImage')}>Tạo ảnh mới</button>
                    <button className={`px-8 py-2.5 rounded-xl font-bold transition-all ${activeTab === 'editImage' ? 'bg-[var(--primary-600)] text-white shadow-lg' : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'}`} onClick={() => setActiveTab('editImage')}>Chỉnh sửa ảnh</button>
                </div>

                <main className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
                    <div className="lg:col-span-4 space-y-6 lg:sticky lg:top-8">
                        <div className="bg-[var(--input-bg)] p-6 rounded-3xl border border-[var(--border-color)] shadow-xl space-y-6">
                            {activeTab === 'newImage' ? (
                                <>
                                    <div className="space-y-2">
                                        <label className="block text-sm font-bold ml-1">Ảnh sản phẩm</label>
                                        <div className="flex flex-col gap-3">
                                            {productImages.map(img => (
                                                <ImagePreview key={img.id} file={img.file} onRemove={() => handleRemoveProductImage(img.id)} settings={img.settings} onToggleSetting={(key, val) => updateProductSettings(img.id, key, val)} className="w-full" />
                                            ))}
                                            <label className="w-full h-24 flex flex-col items-center justify-center border-2 border-dashed border-[var(--input-border)] rounded-2xl cursor-pointer hover:bg-slate-800/20 transition-all group">
                                                <svg xmlns="http://www.w3.org/2000/svg" className="h-8 w-8 text-[var(--text-secondary)] group-hover:scale-110 transition-transform" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" /></svg>
                                                <span className="text-xs text-[var(--text-secondary)] mt-2 font-bold uppercase tracking-tight">Thêm sản phẩm</span>
                                                <input type="file" className="hidden" accept="image/*" multiple onChange={handleProductImageUpload} />
                                            </label>
                                        </div>
                                    </div>
                                    <div className="space-y-2">
                                        <label className="block text-sm font-bold ml-1">Tham khảo Style</label>
                                        {referenceImage ? <ImagePreview file={referenceImage} onRemove={() => setReferenceImage(null)} /> : (
                                            <label className="w-full h-14 flex items-center justify-center border-2 border-dashed border-[var(--input-border)] rounded-2xl cursor-pointer hover:bg-slate-800/20 transition-all">
                                                <span className="text-xs text-[var(--text-secondary)] font-bold uppercase">Tải ảnh mẫu bố cục</span>
                                                <input type="file" className="hidden" accept="image/*" onChange={(e) => e.target.files && setReferenceImage(e.target.files[0])} />
                                            </label>
                                        )}
                                    </div>

                                    <div className="space-y-4 bg-slate-800/20 p-5 rounded-2xl border border-white/5 shadow-inner">
                                        <div className="space-y-1.5">
                                            <label className="block text-sm font-bold ml-1 opacity-80">Người mẫu (Tùy chọn)</label>
                                            <div className="flex gap-2">
                                                <input 
                                                    list="model-list"
                                                    value={model}
                                                    onChange={(e) => setModel(e.target.value)}
                                                    placeholder="Gõ mô tả hoặc chọn..."
                                                    className="flex-1 p-2.5 text-sm border rounded-xl bg-slate-900/50 border-white/10 outline-none focus:ring-2 focus:ring-[var(--primary-500)] text-[var(--text-primary)]"
                                                />
                                                <datalist id="model-list">
                                                    {MODEL_OPTIONS.map((opt, i) => <option key={i} value={opt} />)}
                                                </datalist>
                                                <select 
                                                    value={smileType}
                                                    onChange={(e) => setSmileType(e.target.value)}
                                                    className="w-32 p-2.5 text-sm border rounded-xl bg-slate-900/50 border-white/10 outline-none text-[var(--text-primary)] cursor-pointer"
                                                >
                                                    {SMILE_OPTIONS.map((opt, i) => <option key={i} value={opt}>{opt}</option>)}
                                                </select>
                                            </div>
                                        </div>

                                        <div className="space-y-1.5">
                                            <label className="block text-sm font-bold ml-1 opacity-80">Trang phục (Tùy chọn)</label>
                                            <input 
                                                list="outfit-list"
                                                value={outfit}
                                                onChange={(e) => setOutfit(e.target.value)}
                                                placeholder="Gõ mô tả hoặc chọn..."
                                                className="w-full p-2.5 text-sm border rounded-xl bg-slate-900/50 border-white/10 outline-none focus:ring-2 focus:ring-[var(--primary-500)] text-[var(--text-primary)]"
                                            />
                                            <datalist id="outfit-list">
                                                {OUTFIT_OPTIONS.map((opt, i) => <option key={i} value={opt} />)}
                                            </datalist>
                                        </div>

                                        <div className="space-y-1.5">
                                            <label className="block text-sm font-bold ml-1 opacity-80">Bối cảnh (Tùy chọn)</label>
                                            <div className="flex items-center gap-2 mb-1 px-1">
                                                <input
                                                    type="checkbox"
                                                    id={`${activeTab}-useBgColor`}
                                                    checked={useBackgroundColor}
                                                    onChange={(e) => setUseBackgroundColor(e.target.checked)}
                                                    className="h-4 w-4 rounded border-gray-300 text-[var(--primary-600)] cursor-pointer"
                                                />
                                                <label htmlFor={`${activeTab}-useBgColor`} className="text-[11px] font-medium opacity-60 uppercase tracking-wider cursor-pointer select-none">Sử dụng màu đơn sắc</label>
                                                {useBackgroundColor && (
                                                    <input 
                                                        type="color" 
                                                        value={backgroundColor} 
                                                        onChange={(e) => setBackgroundColor(e.target.value)}
                                                        className="w-6 h-6 p-0 border-none bg-transparent cursor-pointer ml-auto"
                                                    />
                                                )}
                                            </div>
                                            <input 
                                                list="bg-list"
                                                value={background}
                                                onChange={(e) => setBackground(e.target.value)}
                                                disabled={useBackgroundColor}
                                                placeholder="Gõ mô tả bối cảnh..."
                                                className={`w-full p-2.5 text-sm border rounded-xl bg-slate-900/50 border-white/10 outline-none focus:ring-2 focus:ring-[var(--primary-500)] text-[var(--text-primary)] transition-opacity ${useBackgroundColor ? 'opacity-30 cursor-not-allowed' : 'opacity-100'}`}
                                            />
                                            <datalist id="bg-list">
                                                {BACKGROUND_OPTIONS.map((opt, i) => <option key={i} value={opt} />)}
                                            </datalist>
                                        </div>

                                        <div className="grid grid-cols-2 gap-3">
                                            <div className="space-y-1.5">
                                                <label className="block text-sm font-bold ml-1 opacity-80">Góc chụp</label>
                                                <input 
                                                    list="shot-list"
                                                    value={shotType}
                                                    onChange={(e) => setShotType(e.target.value)}
                                                    placeholder="Gõ góc chụp..."
                                                    className="w-full p-2.5 text-sm border rounded-xl bg-slate-900/50 border-white/10 outline-none focus:ring-2 focus:ring-[var(--primary-500)] text-[var(--text-primary)]"
                                                />
                                                <datalist id="shot-list">
                                                    {SHOT_TYPES.map((opt, i) => <option key={i} value={opt} />)}
                                                </datalist>
                                            </div>
                                            <div className="space-y-1.5">
                                                <label className="block text-sm font-bold ml-1 opacity-80">Kiểu trang trí</label>
                                                <input 
                                                    list="preset-list"
                                                    value={presetPrompt}
                                                    onChange={(e) => setPresetPrompt(e.target.value)}
                                                    placeholder="Gõ style trang trí..."
                                                    className="w-full p-2.5 text-sm border rounded-xl bg-slate-900/50 border-white/10 outline-none focus:ring-2 focus:ring-[var(--primary-500)] text-[var(--text-primary)]"
                                                />
                                                <datalist id="preset-list">
                                                    {PRESET_PROMPTS.map((opt, i) => <option key={i} value={opt} />)}
                                                </datalist>
                                            </div>
                                        </div>
                                    </div>

                                    <div className="border border-[var(--border-color)] bg-[var(--input-bg)] rounded-2xl shadow-inner p-5 space-y-5">
                                        <h2 className="text-lg font-bold text-[var(--text-primary)] flex items-center gap-2">
                                            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-[var(--primary-500)]" viewBox="0 0 20 20" fill="currentColor">
                                                <path fillRule="evenodd" d="M11.49 3.17c-.38-1.56-2.6-1.56-2.98 0a1.532 1.532 0 01-2.286.948c-1.372-.836-2.942.734-2.106 2.106.54.886.061 2.042-.947 2.287-1.561.379-1.561 2.6 0 2.978a1.532 1.532 0 01.947 2.287c-.836 1.372.734 2.942 2.106 2.106a1.532 1.532 0 012.287.947c.379 1.561 2.6 1.561 2.978 0a1.533 1.533 0 012.287-.947c1.372.836 2.942-.734 2.106-2.106a1.533 1.533 0 01.947-2.287c1.561-.379 1.561-2.6 0-2.978a1.532 1.532 0 01-.947-2.287c.836-1.372-.734-2.942-2.106-2.106a1.532 1.532 0 01-2.287-.947zM10 13a3 3 0 100-6 3 3 0 000 6z" clipRule="evenodd" />
                                            </svg>
                                            Tùy chọn bổ sung
                                        </h2>
                                        <div className="space-y-4">
                                            <div className="grid grid-cols-2 gap-3">
                                                <div>
                                                    <label className="block text-[10px] uppercase font-bold mb-1 opacity-60">Tỉ lệ ảnh</label>
                                                    <select value={aspectRatio} onChange={(e) => setAspectRatio(e.target.value)} className="w-full p-2 text-sm border rounded-lg bg-slate-900/50 border-white/10 outline-none text-[var(--text-primary)]">
                                                        <option value="1:1">1:1 (Vuông)</option>
                                                        <option value="2:3">2:3 (Dọc)</option>
                                                        <option value="3:2">3:2 (Ngang)</option>
                                                        <option value="3:4">3:4 (Dọc)</option>
                                                        <option value="4:3">4:3 (Ngang)</option>
                                                        <option value="4:5">4:5 (Dọc)</option>
                                                        <option value="5:4">5:4 (Ngang)</option>
                                                        <option value="9:16">9:16 (Story)</option>
                                                        <option value="16:9">16:9 (Youtube)</option>
                                                        <option value="21:9">21:9 (Ngang)</option>
                                                    </select>
                                                </div>
                                                <div>
                                                    <label className="block text-[10px] uppercase font-bold mb-1 opacity-60">Số lượng ảnh</label>
                                                    <select value={outputCount} onChange={(e) => setOutputCount(e.target.value)} className="w-full p-2 text-sm border rounded-lg bg-slate-900/50 border-white/10 outline-none text-[var(--text-primary)]">
                                                        <option value="1">1 ảnh</option>
                                                        <option value="2">2 ảnh</option>
                                                        <option value="4">4 ảnh</option>
                                                    </select>
                                                </div>
                                            </div>
                                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 border border-white/5 rounded-xl p-2 bg-slate-900/30">
                                                {CUSTOM_PROMPT_OPTIONS.map((option) => (
                                                    <CheckboxItem
                                                        key={option.id}
                                                        id={`${activeTab}-${option.id}`}
                                                        label={option.label}
                                                        value={option.value}
                                                        checked={customPrompts.includes(option.value)}
                                                        onChange={handleCustomPromptChange}
                                                    />
                                                ))}
                                            </div>
                                        </div>
                                    </div>
                                    
                                    <div className="space-y-2">
                                        <label className="block text-sm font-bold ml-1">Yêu cầu bổ sung (Prompt tùy chỉnh)</label>
                                        <textarea 
                                            value={customTextPrompt} 
                                            onChange={(e) => setCustomTextPrompt(e.target.value)} 
                                            rows={4} 
                                            className="w-full p-4 rounded-2xl border border-[var(--input-border)] bg-slate-900/20 outline-none focus:ring-2 focus:ring-[var(--primary-500)] text-sm shadow-inner text-[var(--text-primary)] resize-none" 
                                            placeholder="Gõ các yêu cầu chi tiết khác tại đây..." 
                                        />
                                    </div>

                                    <Accordion title="Chèn văn bản (Beta)" defaultOpen={false}>
                                        <div className="space-y-4">
                                            <div className="space-y-3">
                                                <input type="text" placeholder="Tiêu đề chính" value={mainTitle} onChange={(e) => setMainTitle(e.target.value)} className="w-full p-2.5 text-sm border rounded-xl bg-slate-900/50 border-white/10 outline-none text-[var(--text-primary)]" />
                                                <input type="text" placeholder="Tiêu đề phụ" value={subTitle} onChange={(e) => setSubTitle(e.target.value)} className="w-full p-2.5 text-sm border rounded-xl bg-slate-900/50 border-white/10 outline-none text-[var(--text-primary)]" />
                                            </div>

                                            <div className="space-y-2">
                                                <label className="block text-[11px] uppercase font-bold opacity-60 ml-1">Ảnh mẫu phong cách chữ</label>
                                                {typographyRefImage ? (
                                                    <ImagePreview 
                                                        file={typographyRefImage} 
                                                        onRemove={() => setTypographyRefImage(null)} 
                                                        className="w-full border-indigo-500/30 shadow-inner"
                                                    />
                                                ) : (
                                                    <label className="w-full h-16 flex items-center justify-center border-2 border-dashed border-[var(--input-border)] rounded-2xl cursor-pointer hover:bg-slate-800/20 transition-all group">
                                                        <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-[var(--text-secondary)] mr-2 group-hover:scale-110 transition-transform" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>
                                                        <span className="text-[10px] text-[var(--text-secondary)] font-bold uppercase tracking-tight">Tải mẫu font / 3D / Đồ họa</span>
                                                        <input type="file" className="hidden" accept="image/*" onChange={(e) => e.target.files && setTypographyRefImage(e.target.files[0])} />
                                                    </label>
                                                )}
                                            </div>

                                            <TextPositionSelector value={textPosition} onChange={setTextPosition} label="Vị trí văn bản" />
                                        </div>
                                    </Accordion>
                                </>
                            ) : (
                                <div className="space-y-4">
                                    {!editingImageBase64 ? (
                                        <div className="border-2 border-dashed border-[var(--input-border)] rounded-3xl p-10 text-center bg-slate-900/20 shadow-inner">
                                            <input type="file" id="image-upload" className="hidden" accept="image/*" onChange={(e) => e.target.files && setImageToEdit(e.target.files[0])} />
                                            <label htmlFor="image-upload" className="cursor-pointer flex flex-col items-center group">
                                                <div className="w-20 h-20 rounded-full bg-[var(--primary-50)] flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
                                                    <svg xmlns="http://www.w3.org/2000/svg" className="h-10 w-10 text-[var(--primary-600)]" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>
                                                </div>
                                                <span className="text-[var(--text-primary)] font-bold">Tải ảnh cần chỉnh sửa</span>
                                            </label>
                                            {lastGeneratedImages.length > 0 && (
                                                <div className="mt-8 pt-6 border-t border-[var(--border-color)]">
                                                    <p className="text-[10px] text-[var(--text-secondary)] uppercase font-bold tracking-widest mb-4">Kết quả gần nhất</p>
                                                    <div className="flex gap-2 overflow-x-auto pb-2 justify-center scrollbar-hide">
                                                        {lastGeneratedImages.map((img, idx) => (
                                                            <button key={idx} onClick={() => handleSelectImageForEditing(img)} className="w-14 h-14 shrink-0 border-2 border-transparent rounded-xl overflow-hidden hover:border-[var(--primary-500)] transition-all shadow-sm"><img src={`data:image/png;base64,${img}`} className="w-full h-full object-cover" alt="" /></button>
                                                        ))}
                                                    </div>
                                                </div>
                                            )}
                                        </div>
                                    ) : (
                                        <div className="space-y-4">
                                            <ImagePreview file={editingImageBase64} onRemove={clearEditImage} settings={editImageSettings} onToggleSetting={updateEditSettings} className="w-full" />
                                            <div className="bg-slate-900/30 p-4 rounded-2xl border border-white/5 space-y-3">
                                                <div className="flex justify-between text-xs font-bold uppercase tracking-wider opacity-60"><span>XOAY</span><span>{rotation}°</span></div>
                                                <input type="range" min="0" max="360" step="90" value={rotation} onChange={e => setRotation(Number(e.target.value))} className="w-full h-1.5 bg-slate-700 appearance-none rounded-full cursor-pointer" />
                                                <div className="grid grid-cols-2 gap-4">
                                                    <div className="space-y-1">
                                                        <div className="flex justify-between text-[10px] font-bold"><span>SÁNG</span><span>{brightness}%</span></div>
                                                        <input type="range" min="50" max="150" value={brightness} onChange={e => setBrightness(Number(e.target.value))} className="w-full h-1.5 bg-slate-700 appearance-none rounded-full cursor-pointer" />
                                                    </div>
                                                    <div className="space-y-1">
                                                        <div className="flex justify-between text-[10px] font-bold"><span>TƯƠNG PHẢN</span><span>{contrast}%</span></div>
                                                        <input type="range" min="50" max="150" value={contrast} onChange={e => setContrast(Number(e.target.value))} className="w-full h-1.5 bg-slate-700 appearance-none rounded-full cursor-pointer" />
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    )}

                                    <div className="space-y-4 bg-slate-800/20 p-5 rounded-2xl border border-white/5 shadow-inner">
                                        <div className="space-y-1.5">
                                            <label className="block text-sm font-bold ml-1 opacity-80">Người mẫu (Tùy chọn)</label>
                                            <div className="flex gap-2">
                                                <input 
                                                    list="model-list-edit"
                                                    value={model}
                                                    onChange={(e) => setModel(e.target.value)}
                                                    placeholder="Gõ mô tả hoặc chọn..."
                                                    className="flex-1 p-2.5 text-sm border rounded-xl bg-slate-900/50 border-white/10 outline-none focus:ring-2 focus:ring-[var(--primary-500)] text-[var(--text-primary)]"
                                                />
                                                <datalist id="model-list-edit">
                                                    {MODEL_OPTIONS.map((opt, i) => <option key={i} value={opt} />)}
                                                </datalist>
                                                <select 
                                                    value={smileType}
                                                    onChange={(e) => setSmileType(e.target.value)}
                                                    className="w-32 p-2.5 text-sm border rounded-xl bg-slate-900/50 border-white/10 outline-none text-[var(--text-primary)] cursor-pointer"
                                                >
                                                    {SMILE_OPTIONS.map((opt, i) => <option key={i} value={opt}>{opt}</option>)}
                                                </select>
                                            </div>
                                        </div>

                                        <div className="space-y-1.5">
                                            <label className="block text-sm font-bold ml-1 opacity-80">Trang phục (Tùy chọn)</label>
                                            <input 
                                                list="outfit-list-edit"
                                                value={outfit}
                                                onChange={(e) => setOutfit(e.target.value)}
                                                placeholder="Gõ mô tả hoặc chọn..."
                                                className="w-full p-2.5 text-sm border rounded-xl bg-slate-900/50 border-white/10 outline-none focus:ring-2 focus:ring-[var(--primary-500)] text-[var(--text-primary)]"
                                            />
                                            <datalist id="outfit-list-edit">
                                                {OUTFIT_OPTIONS.map((opt, i) => <option key={i} value={opt} />)}
                                            </datalist>
                                        </div>

                                        <div className="space-y-1.5">
                                            <label className="block text-sm font-bold ml-1 opacity-80">Bối cảnh (Tùy chọn)</label>
                                            <div className="flex items-center gap-2 mb-1 px-1">
                                                <input
                                                    type="checkbox"
                                                    id={`${activeTab}-useBgColor-edit`}
                                                    checked={useBackgroundColor}
                                                    onChange={(e) => setUseBackgroundColor(e.target.checked)}
                                                    className="h-4 w-4 rounded border-gray-300 text-[var(--primary-600)] cursor-pointer"
                                                />
                                                <label htmlFor={`${activeTab}-useBgColor-edit`} className="text-[11px] font-medium opacity-60 uppercase tracking-wider cursor-pointer select-none">Sử dụng màu đơn sắc</label>
                                                {useBackgroundColor && (
                                                    <input 
                                                        type="color" 
                                                        value={backgroundColor} 
                                                        onChange={(e) => setBackgroundColor(e.target.value)}
                                                        className="w-6 h-6 p-0 border-none bg-transparent cursor-pointer ml-auto"
                                                    />
                                                )}
                                            </div>
                                            <input 
                                                list="bg-list-edit"
                                                value={background}
                                                onChange={(e) => setBackground(e.target.value)}
                                                disabled={useBackgroundColor}
                                                placeholder="Gõ mô tả bối cảnh..."
                                                className={`w-full p-2.5 text-sm border rounded-xl bg-slate-900/50 border-white/10 outline-none focus:ring-2 focus:ring-[var(--primary-500)] text-[var(--text-primary)] transition-opacity ${useBackgroundColor ? 'opacity-30 cursor-not-allowed' : 'opacity-100'}`}
                                            />
                                            <datalist id="bg-list-edit">
                                                {BACKGROUND_OPTIONS.map((opt, i) => <option key={i} value={opt} />)}
                                            </datalist>
                                        </div>

                                        <div className="grid grid-cols-2 gap-3">
                                            <div className="space-y-1.5">
                                                <label className="block text-sm font-bold ml-1 opacity-80">Góc chụp</label>
                                                <input 
                                                    list="shot-list-edit"
                                                    value={shotType}
                                                    onChange={(e) => setShotType(e.target.value)}
                                                    placeholder="Gõ góc chụp..."
                                                    className="w-full p-2.5 text-sm border rounded-xl bg-slate-900/50 border-white/10 outline-none focus:ring-2 focus:ring-[var(--primary-500)] text-[var(--text-primary)]"
                                                />
                                                <datalist id="shot-list-edit">
                                                    {SHOT_TYPES.map((opt, i) => <option key={i} value={opt} />)}
                                                </datalist>
                                            </div>
                                            <div className="space-y-1.5">
                                                <label className="block text-sm font-bold ml-1 opacity-80">Kiểu trang trí</label>
                                                <input 
                                                    list="preset-list-edit"
                                                    value={presetPrompt}
                                                    onChange={(e) => setPresetPrompt(e.target.value)}
                                                    placeholder="Gõ style trang trí..."
                                                    className="w-full p-2.5 text-sm border rounded-xl bg-slate-900/50 border-white/10 outline-none focus:ring-2 focus:ring-[var(--primary-500)] text-[var(--text-primary)]"
                                                />
                                                <datalist id="preset-list-edit">
                                                    {PRESET_PROMPTS.map((opt, i) => <option key={i} value={opt} />)}
                                                </datalist>
                                            </div>
                                        </div>
                                    </div>

                                    <div className="border border-[var(--border-color)] bg-[var(--input-bg)] rounded-2xl shadow-inner p-5 space-y-5">
                                        <h2 className="text-lg font-bold text-[var(--text-primary)] flex items-center gap-2">
                                            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-[var(--primary-500)]" viewBox="0 0 20 20" fill="currentColor">
                                                <path fillRule="evenodd" d="M11.49 3.17c-.38-1.56-2.6-1.56-2.98 0a1.532 1.532 0 01-2.286.948c-1.372-.836-2.942.734-2.106 2.106.54.886.061 2.042-.947 2.287-1.561.379-1.561 2.6 0 2.978a1.532 1.532 0 01.947 2.287c-.836 1.372.734 2.942 2.106 2.106a1.532 1.532 0 012.287.947c.379 1.561 2.6 1.561 2.978 0a1.533 1.533 0 012.287-.947c1.372.836 2.942-.734 2.106-2.106a1.533 1.533 0 01.947-2.287c1.561-.379 1.561-2.6 0-2.978a1.532 1.532 0 01-.947-2.287c.836-1.372-.734-2.942-2.106-2.106a1.532 1.532 0 01-2.287-.947zM10 13a3 3 0 100-6 3 3 0 000 6z" clipRule="evenodd" />
                                            </svg>
                                            Tùy chọn bổ sung
                                        </h2>
                                        <div className="space-y-4">
                                            <div className="grid grid-cols-2 gap-3">
                                                <div>
                                                    <label className="block text-[10px] uppercase font-bold mb-1 opacity-60">Tỉ lệ ảnh</label>
                                                    <select value={aspectRatio} onChange={(e) => setAspectRatio(e.target.value)} className="w-full p-2 text-sm border rounded-lg bg-slate-900/50 border-white/10 outline-none text-[var(--text-primary)]">
                                                        <option value="1:1">1:1 (Vuông)</option>
                                                        <option value="2:3">2:3 (Dọc)</option>
                                                        <option value="3:2">3:2 (Ngang)</option>
                                                        <option value="3:4">3:4 (Dọc)</option>
                                                        <option value="4:3">4:3 (Ngang)</option>
                                                        <option value="4:5">4:5 (Dọc)</option>
                                                        <option value="5:4">5:4 (Ngang)</option>
                                                        <option value="9:16">9:16 (Story)</option>
                                                        <option value="16:9">16:9 (Youtube)</option>
                                                        <option value="21:9">21:9 (Ngang)</option>
                                                    </select>
                                                </div>
                                                <div>
                                                    <label className="block text-[10px] uppercase font-bold mb-1 opacity-60">Số lượng ảnh</label>
                                                    <select value={outputCount} onChange={(e) => setOutputCount(e.target.value)} className="w-full p-2 text-sm border rounded-lg bg-slate-900/50 border-white/10 outline-none text-[var(--text-primary)]">
                                                        <option value="1">1 ảnh</option>
                                                        <option value="2">2 ảnh</option>
                                                        <option value="4">4 ảnh</option>
                                                    </select>
                                                </div>
                                            </div>
                                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 border border-white/5 rounded-xl p-2 bg-slate-900/30">
                                                {CUSTOM_PROMPT_OPTIONS.map((option) => (
                                                    <CheckboxItem
                                                        key={option.id}
                                                        id={`${activeTab}-${option.id}`}
                                                        label={option.label}
                                                        value={option.value}
                                                        checked={customPrompts.includes(option.value)}
                                                        onChange={handleCustomPromptChange}
                                                    />
                                                ))}
                                            </div>
                                        </div>
                                    </div>

                                    <div className="space-y-2">
                                        <label className="block text-sm font-bold ml-1">Yêu cầu bổ sung (Prompt tùy chỉnh)</label>
                                        <textarea 
                                            value={customTextPrompt} 
                                            onChange={(e) => setCustomTextPrompt(e.target.value)} 
                                            rows={4} 
                                            className="w-full p-4 rounded-2xl border border-[var(--input-border)] bg-slate-900/20 outline-none focus:ring-2 focus:ring-[var(--primary-500)] text-sm shadow-inner text-[var(--text-primary)] resize-none" 
                                            placeholder="Gõ các yêu cầu bổ sung tại đây..." 
                                        />
                                    </div>
                                </div>
                            )}

                            {error && <div className="bg-red-50 text-red-600 p-4 rounded-2xl text-xs border border-red-200 font-medium">{error}</div>}
                            <div className="flex gap-3 pt-4">
                                <button onClick={handleGenerate} disabled={isLoading} className="flex-1 bg-gradient-to-br from-[var(--primary-600)] to-[var(--primary-500)] text-white py-4 rounded-2xl font-bold shadow-xl active:scale-95 transition-all disabled:opacity-50 select-none">
                                    {isLoading ? (
                                        <span className="flex items-center justify-center gap-2">
                                            <svg className="animate-spin h-5 w-5 text-white" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path></svg>
                                            Đang xử lý...
                                        </span>
                                    ) : (activeTab === 'newImage' ? 'Bắt đầu tạo ảnh' : 'Chỉnh sửa ngay')}
                                </button>
                                <button onClick={handleResetForm} className="px-5 py-4 bg-slate-200/50 rounded-2xl hover:bg-slate-300/50 transition-colors shadow-lg group" title="Xóa tất cả và làm lại">
                                    <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6 group-hover:rotate-180 transition-transform duration-500" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" /></svg>
                                </button>
                            </div>
                        </div>
                    </div>

                    <div className="lg:col-span-8" ref={resultsAccordionRef}>
                         <div className="bg-[var(--input-bg)] rounded-3xl border border-[var(--border-color)] shadow-xl overflow-hidden h-full min-h-[600px] flex flex-col">
                            <div className="p-6 border-b border-[var(--border-color)] flex justify-between items-center bg-white/30 backdrop-blur-md">
                                <h2 className="text-2xl font-black text-transparent bg-clip-text bg-gradient-to-r from-[var(--primary-700)] to-[var(--primary-500)] uppercase">Phòng trưng bày</h2>
                                <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-widest opacity-50">
                                    <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse"></span> Sẵn sàng
                                </div>
                            </div>
                            <div className="p-8 flex-1 bg-[var(--background-content)] overflow-y-auto">
                                {(activeTab === 'newImage' ? generatedImages : editTabGeneratedImages).length === 0 ? (
                                    <div className="h-full flex flex-col items-center justify-center opacity-20 gap-4">
                                        <div className="w-32 h-32 rounded-full bg-slate-200/50 flex items-center justify-center border-2 border-dashed border-[var(--border-color)]">
                                            <svg xmlns="http://www.w3.org/2000/svg" className="h-12 w-12" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>
                                        </div>
                                        <p className="text-sm font-bold uppercase tracking-widest text-center">Kết quả hiển thị tại đây</p>
                                    </div>
                                ) : (
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-8 animate-in fade-in zoom-in duration-500">
                                        {(activeTab === 'newImage' ? generatedImages : editTabGeneratedImages).map((img, idx) => (
                                            <ResultCard key={idx} base64Image={img} onEdit={handleEditResult} onRegenerate={handleGenerate} onUpscale={() => handleUpscaleImage(img)} onClick={() => setModalImage(`data:image/png;base64,${img}`)} />
                                        ))}
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                </main>
            </div>
            {isLoading && <LoadingOverlay message={loadingMessage} />}
            {isModalOpen.current && modalImage && (
                <ImageModal imageSrc={modalImage} onClose={() => setModalImage(null)} onDownload={() => {
                    const link = document.createElement('a');
                    link.href = modalImage;
                    link.download = `adp-gen-${Date.now()}.png`;
                    document.body.appendChild(link);
                    link.click();
                    document.body.removeChild(link);
                } } onEdit={() => handleEditResult(modalImage.split(',')[1])} onRegenerate={handleGenerate} onUpscale={() => handleUpscaleImage(modalImage.split(',')[1])} isLoading={isLoading} loadingMessage={loadingMessage} regenerateTooltip="Tạo lại ảnh này" />
            )}
        </div>
    );
};

export default App;
