import React, { useState, useEffect, useRef } from 'react';
import { useAuth } from '../lib/auth-context';
import { supabase } from '../lib/supabase';
import {
  parseTamilCommand,
  formatTamilCurrency,
  TamilCommand
} from '../lib/tamil-voice';
import { Mic, MicOff, Volume2, X, Send } from 'lucide-react';

// Type declarations for Web Speech API
interface SpeechRecognitionEvent {
  resultIndex: number;
  results: SpeechRecognitionResultList;
}

interface SpeechRecognitionResultList {
  [index: number]: SpeechRecognitionResult;
  length: number;
}

interface SpeechRecognitionResult {
  [index: number]: SpeechRecognitionAlternative;
  isFinal: boolean;
}

interface SpeechRecognitionAlternative {
  transcript: string;
}

interface SpeechRecognitionErrorEvent {
  error: string;
}

interface SpeechRecognitionInstance {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: SpeechRecognitionEvent) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEvent) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

interface VoiceAssistantProps {
  onCommandExecuted?: () => void;
}

export function VoiceAssistant({ onCommandExecuted }: VoiceAssistantProps) {
  const { user } = useAuth();
  const [isListening, setIsListening] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [response, setResponse] = useState('');
  const [showPanel, setShowPanel] = useState(false);
  const [textInput, setTextInput] = useState('');
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const synthRef = useRef<SpeechSynthesis | null>(null);

  useEffect(() => {
    // Initialize Speech Recognition
    const SpeechRecognitionAPI = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

    if (SpeechRecognitionAPI) {
      const recognition = new SpeechRecognitionAPI() as SpeechRecognitionInstance;
      recognition.continuous = false;
      recognition.interimResults = true;
      recognition.lang = 'ta-IN';

      recognition.onresult = (event: SpeechRecognitionEvent) => {
        const current = event.resultIndex;
        const transcriptText = event.results[current][0].transcript;
        setTranscript(transcriptText);

        if (event.results[current].isFinal) {
          handleCommand(transcriptText);
        }
      };

      recognition.onerror = (event: SpeechRecognitionErrorEvent) => {
        console.error('Speech recognition error:', event.error);
        setIsListening(false);
      };

      recognition.onend = () => {
        setIsListening(false);
      };

      recognitionRef.current = recognition;
    }

    // Initialize Speech Synthesis
    synthRef.current = window.speechSynthesis;

    return () => {
      if (recognitionRef.current) {
        recognitionRef.current.abort();
      }
    };
  }, []);

  const speak = (text: string) => {
    if (synthRef.current) {
      synthRef.current.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = 'ta-IN';
      utterance.rate = 0.9;
      synthRef.current.speak(utterance);
    }
  };

  const toggleListening = () => {
    if (!recognitionRef.current) {
      alert('உங்கள் உலாவி பேச்சு அங்கீகாரத்தை ஆதரிக்கவில்லை');
      return;
    }

    if (isListening) {
      recognitionRef.current.stop();
      setIsListening(false);
    } else {
      setTranscript('');
      setResponse('');
      recognitionRef.current.start();
      setIsListening(true);
    }
  };

  const handleCommand = async (text: string) => {
    setIsProcessing(true);
    const command = parseTamilCommand(text);

    if (command) {
      const result = await executeCommand(command);
      setResponse(result);
      speak(result);
    } else {
      const unknownResponse = 'மன்னிக்கவும். புரிந்துகொள்ள முடியவில்லை. மீண்டும் முயற்சி செய்யவும்.';
      setResponse(unknownResponse);
      speak(unknownResponse);
    }

    setIsProcessing(false);
    onCommandExecuted?.();
  };

  const executeCommand = async (command: TamilCommand): Promise<string> => {
    if (!user) return 'தயவுசெய்து உள்நுழைந்து மீண்டும் முயற்சி செய்யவும்.';

    switch (command.type) {
      case 'purchase':
        return await handlePurchase(command);
      case 'sale':
        return await handleSale(command);
      case 'expense':
        return await handleExpense(command);
      case 'saving':
        return await handleSaving(command);
      case 'query':
        return await handleQuery(command);
      default:
        return 'புரிந்துகொள்ள முடியவில்லை.';
    }
  };

  const handlePurchase = async (command: TamilCommand): Promise<string> => {
    if (!command.product || !command.quantity || !command.price) {
      return 'தயவுசெய்து பொருள், அளவு மற்றும் விலையை கூறவும்.';
    }

    try {
      // Find or create product
      let product = await findProduct(command.product);
      if (!product) {
        const { data: newProduct, error: productError } = await supabase
          .from('products')
          .insert({
            product_name: command.product,
            product_name_tamil: command.product,
            unit: 'கிலோ',
            user_id: user!.id
          })
          .select()
          .single();

        if (productError) throw productError;
        product = newProduct;
      }

      // Add purchase
      const { error: purchaseError } = await supabase
        .from('purchases')
        .insert({
          product_id: product.id,
          quantity: command.quantity,
          purchase_price: command.price,
          total_amount: command.price,
          user_id: user!.id
        });

      if (purchaseError) throw purchaseError;

      return `${command.product} ${command.quantity} ${formatTamilCurrency(command.price)} வாங்கினோம். பதிவு செய்யப்பட்டது.`;
    } catch (error) {
      console.error('Error in purchase:', error);
      return 'கொள்முதல் பதிவு செய்ய முடியவில்லை.';
    }
  };

  const handleSale = async (command: TamilCommand): Promise<string> => {
    if (!command.product || !command.quantity || !command.price) {
      return 'தயவுசெய்து பொருள், அளவு மற்றும் விலையை கூறவும்.';
    }

    try {
      const product = await findProduct(command.product);
      if (!product) {
        return `${command.product} பொருள் காணவில்லை.`;
      }

      // Get stock
      const { data: stock } = await supabase
        .from('stock_summary')
        .select('*')
        .eq('product_id', product.id)
        .single();

      if (!stock || stock.available_quantity < command.quantity) {
        const available = stock?.available_quantity || 0;
        return `இருப்பில் போதுமான அளவு இல்லை. கிடைக்கும்: ${available} ${product.unit}`;
      }

      const unitPrice = command.price / command.quantity;
      const profitAmount = (unitPrice - (stock?.last_purchase_price || 0)) * command.quantity;

      // Add sale
      const { error: saleError } = await supabase
        .from('sales')
        .insert({
          product_id: product.id,
          quantity_sold: command.quantity,
          selling_price: unitPrice,
          total_amount: command.price,
          profit_amount: profitAmount,
          user_id: user!.id
        });

      if (saleError) throw saleError;

      return `${command.product} ${command.quantity} விற்றோம். ${formatTamilCurrency(command.price)}. லாபம்: ${formatTamilCurrency(profitAmount)}`;
    } catch (error) {
      console.error('Error in sale:', error);
      return 'விற்பனை பதிவு செய்ய முடியவில்லை.';
    }
  };

  const handleExpense = async (command: TamilCommand): Promise<string> => {
    if (!command.price) {
      return 'தயவுசெய்து செலவு தொகையை கூறவும்.';
    }

    try {
      const { error } = await supabase
        .from('expenses')
        .insert({
          expense_category: command.product || 'பிற',
          amount: command.price,
          user_id: user!.id
        });

      if (error) throw error;

      return `${formatTamilCurrency(command.price)} செலவு பதிவு செய்யப்பட்டது.`;
    } catch (error) {
      console.error('Error in expense:', error);
      return 'செலவு பதிவு செய்ய முடியவில்லை.';
    }
  };

  const handleSaving = async (command: TamilCommand): Promise<string> => {
    if (!command.price) {
      return 'தயவுசெய்து சேமிப்பு தொகையை கூறவும்.';
    }

    try {
      const { error } = await supabase
        .from('savings')
        .insert({
          amount: command.price,
          user_id: user!.id
        });

      if (error) throw error;

      return `${formatTamilCurrency(command.price)} சேமிப்பு பதிவு செய்யப்பட்டது.`;
    } catch (error) {
      console.error('Error in saving:', error);
      return 'சேமிப்பு பதிவு செய்ய முடியவில்லை.';
    }
  };

  const handleQuery = async (command: TamilCommand): Promise<string> => {
    try {
      switch (command.queryType) {
        case 'stock': {
          if (!command.product) {
            return 'தயவுசெய்து பொருளின் பெயரை கூறவும்.';
          }
          const product = await findProduct(command.product);
          if (!product) {
            return `${command.product} பொருள் காணவில்லை.`;
          }
          const { data: stock } = await supabase
            .from('stock_summary')
            .select('*')
            .eq('product_id', product.id)
            .single();

          return `${command.product} இருப்பு: ${stock?.available_quantity || 0} ${product.unit}`;
        }

        case 'price': {
          if (!command.product) {
            return 'தயவுசெய்து பொருளின் பெயரை கூறவும்.';
          }
          const product = await findProduct(command.product);
          if (!product) {
            return `${command.product} பொருள் காணவில்லை.`;
          }
          const { data: stock } = await supabase
            .from('stock_summary')
            .select('*')
            .eq('product_id', product.id)
            .single();

          const purchasePrice = stock?.last_purchase_price || 0;
          const sellingPrice = stock?.last_selling_price || 0;
          return `${command.product} கொள்முதல் விலை: ${formatTamilCurrency(purchasePrice)}/${product.unit}. விற்பனை விலை: ${formatTamilCurrency(sellingPrice)}/${product.unit}`;
        }

        case 'profit': {
          const today = new Date();
          today.setHours(0, 0, 0, 0);

          const { data: sales } = await supabase
            .from('sales')
            .select('profit_amount')
            .eq('user_id', user!.id)
            .gte('sales_date', today.toISOString());

          const { data: expenses } = await supabase
            .from('expenses')
            .select('amount')
            .eq('user_id', user!.id)
            .gte('expense_date', today.toISOString());

          const salesProfit = sales?.reduce((sum, s) => sum + (s.profit_amount || 0), 0) || 0;
          const totalExpenses = expenses?.reduce((sum, e) => sum + (e.amount || 0), 0) || 0;
          const netProfit = salesProfit - totalExpenses;

          return `இன்றைய லாபம்: ${formatTamilCurrency(netProfit)} (விற்பனை லாபம்: ${formatTamilCurrency(salesProfit)}, செலவு: ${formatTamilCurrency(totalExpenses)})`;
        }

        case 'expense': {
          const { data: expenses } = await supabase
            .from('expenses')
            .select('amount')
            .eq('user_id', user!.id);

          const total = expenses?.reduce((sum, e) => sum + (e.amount || 0), 0) || 0;
          return `மொத்த செலவு: ${formatTamilCurrency(total)}`;
        }

        case 'savings': {
          const { data: savings } = await supabase
            .from('savings')
            .select('amount')
            .eq('user_id', user!.id);

          const total = savings?.reduce((sum, s) => sum + (s.amount || 0), 0) || 0;
          return `மொத்த சேமிப்பு: ${formatTamilCurrency(total)}`;
        }

        default:
          return 'புரிந்துகொள்ள முடியவில்லை.';
      }
    } catch (error) {
      console.error('Error in query:', error);
      return 'தகவல் பெற முடியவில்லை.';
    }
  };

  const findProduct = async (name: string) => {
    const { data } = await supabase
      .from('products')
      .select('*')
      .or(`product_name_tamil.ilike.%${name}%,product_name.ilike.%${name}%`)
      .eq('user_id', user!.id)
      .limit(1)
      .single();

    return data;
  };

  const handleTextSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (textInput.trim()) {
      setTranscript(textInput);
      handleCommand(textInput);
      setTextInput('');
    }
  };

  return (
    <div className="voice-assistant-panel">
      {/* Floating button */}
      <button
        onClick={() => setShowPanel(!showPanel)}
        className={`voice-button ${isListening ? 'recording' : ''}`}
      >
        {showPanel ? (
          <X className="w-7 h-7 text-white" />
        ) : isListening ? (
          <MicOff className="w-7 h-7 text-white" />
        ) : (
          <Mic className="w-7 h-7 text-white" />
        )}
      </button>

      {/* Voice panel */}
      {showPanel && (
        <div className="absolute bottom-20 right-0 w-80 sm:w-96 bg-white rounded-2xl shadow-2xl border border-gray-200 overflow-hidden">
          {/* Header */}
          <div className="bg-gradient-to-r from-primary-600 to-primary-700 text-white p-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-white/20 flex items-center justify-center">
                <Mic className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-semibold">குரல் உதவியாளர்</h3>
                <p className="text-sm text-white/80">Tamil Voice Assistant</p>
              </div>
            </div>
          </div>

          {/* Content */}
          <div className="p-4 space-y-4 max-h-80 overflow-auto">
            {/* Status */}
            {isListening && (
              <div className="flex items-center gap-3 p-3 bg-red-50 rounded-xl">
                <div className="flex gap-1">
                  <span className="w-2 h-2 bg-red-500 rounded-full animate-bounce" style={{ animationDelay: '0ms' }}></span>
                  <span className="w-2 h-2 bg-red-500 rounded-full animate-bounce" style={{ animationDelay: '150ms' }}></span>
                  <span className="w-2 h-2 bg-red-500 rounded-full animate-bounce" style={{ animationDelay: '300ms' }}></span>
                </div>
                <span className="text-red-600 font-medium">கேட்கிறது...</span>
              </div>
            )}

            {/* Transcript */}
            {transcript && (
              <div className="p-3 bg-gray-50 rounded-xl">
                <p className="text-sm text-gray-500 mb-1">நீங்கள் சொன்னது:</p>
                <p className="font-medium">{transcript}</p>
              </div>
            )}

            {/* Response */}
            {response && (
              <div className="p-3 bg-primary-50 rounded-xl">
                <div className="flex items-start gap-2">
                  <Volume2 className="w-4 h-4 text-primary-600 mt-1 flex-shrink-0" />
                  <p className="text-primary-800">{response}</p>
                </div>
              </div>
            )}

            {/* Processing indicator */}
            {isProcessing && (
              <div className="flex justify-center py-4">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-600"></div>
              </div>
            )}
          </div>

          {/* Text input */}
          <form onSubmit={handleTextSubmit} className="p-4 border-t border-gray-200">
            <div className="flex gap-2">
              <input
                type="text"
                value={textInput}
                onChange={(e) => setTextInput(e.target.value)}
                placeholder="உரையை உள்ளிடவும்..."
                className="input-field flex-1 py-2 text-base"
              />
              <button
                type="submit"
                disabled={!textInput.trim()}
                className="btn-primary py-2 px-4"
              >
                <Send className="w-5 h-5" />
              </button>
            </div>
          </form>

          {/* Mic button */}
          <div className="p-4 pt-0">
            <button
              onClick={toggleListening}
              className={`w-full py-3 rounded-xl font-medium flex items-center justify-center gap-2 ${
                isListening
                  ? 'bg-red-100 text-red-700 hover:bg-red-200'
                  : 'bg-primary-100 text-primary-700 hover:bg-primary-200'
              }`}
            >
              {isListening ? (
                <>
                  <MicOff className="w-5 h-5" />
                  நிறுத்து
                </>
              ) : (
                <>
                  <Mic className="w-5 h-5" />
                  பேசு
                </>
              )}
            </button>
          </div>

          {/* Example commands */}
          <div className="p-4 bg-gray-50 text-sm">
            <p className="font-medium text-gray-700 mb-2">எடுத்துக்காட்டுகள்:</p>
            <ul className="space-y-1 text-gray-600">
              <li>"அரிசி 25 கிலோ 1200 ரூபாய்க்கு வாங்கினேன்"</li>
              <li>"அரிசி 5 கிலோ 350 ரூபாய்க்கு விற்றேன்"</li>
              <li>"இன்றைய செலவு 500 ரூபாய்"</li>
              <li>"இன்றைய லாபம் என்ன?"</li>
            </ul>
          </div>
        </div>
      )}
    </div>
  );
}
