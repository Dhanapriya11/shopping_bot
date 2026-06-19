export interface TamilCommand {
  type: 'purchase' | 'sale' | 'expense' | 'saving' | 'query';
  product?: string;
  quantity?: number;
  price?: number;
  queryType?: 'stock' | 'price' | 'profit' | 'expense' | 'savings';
}

const tamilMonths = [
  'ஜனவரி', 'பிப்ரவரி', 'மார்ச்', 'ஏப்ரல்', 'மே', 'ஜூன்',
  'ஜூலை', 'ஆகஸ்ட்', 'செப்டம்பர்', 'அக்டோபர்', 'நவம்பர்', 'டிசம்பர்'
];

const expenseCategories: Record<string, string> = {
  'மின்சாரம்': 'electricity',
  'நீர்': 'water',
  'வாடகை': 'rent',
  'போக்குவரத்து': 'transport',
  'உணவு': 'food',
  'பிற': 'other',
  'electrictiy': 'electricity',
  'water': 'water',
  'rent': 'rent',
  'transport': 'transport',
  'food': 'food',
  'other': 'other'
};

export function parseTamilCommand(text: string): TamilCommand | null {
  const cleanText = text.toLowerCase().trim();

  // Purchase patterns: "அரிசி 25 கிலோ 1200 ரூபாய்க்கு வாங்கினேன்"
  const purchasePattern = /(.+?)\s*(\d+(?:\.\d+)?)\s*(?:கிலோ|லிட்டர்|பாட்டில்|பை|முட்டை)?\s*(\d+(?:\.\d+)?)\s*(?:ரூபாய்|ரூபாய்க்கு)\s*வாங்கினேன்/;
  const purchaseMatch = cleanText.match(purchasePattern);
  if (purchaseMatch) {
    return {
      type: 'purchase',
      product: purchaseMatch[1].trim(),
      quantity: parseFloat(purchaseMatch[2]),
      price: parseFloat(purchaseMatch[3])
    };
  }

  // Sale patterns: "அரிசி 5 கிலோ 350 ரூபாய்க்கு விற்றேன்"
  const salePattern = /(.+?)\s*(\d+(?:\.\d+)?)\s*(?:கிலோ|லிட்டர்|பாட்டில்|பை|முட்டை)?\s*(\d+(?:\.\d+)?)\s*(?:ரூபாய்|ரூபாய்க்கு)\s*விற்றேன்/;
  const saleMatch = cleanText.match(salePattern);
  if (saleMatch) {
    return {
      type: 'sale',
      product: saleMatch[1].trim(),
      quantity: parseFloat(saleMatch[2]),
      price: parseFloat(saleMatch[3])
    };
  }

  // Expense patterns: "இன்றைய செலவு 500 ரூபாய்" or "மின்சாரம் 500 ரூபாய்"
  const expensePattern = /(?:இன்றைய\s*)?செலவு\s*(\d+(?:\.\d+)?)\s*(?:ரூபாய்)?|(.+?)\s*(\d+(?:\.\d+)?)\s*(?:ரூபாய்)\s*செலவு/;
  const expenseMatch = cleanText.match(expensePattern);
  if (expenseMatch) {
    const amount = expenseMatch[1] || expenseMatch[3];
    const category = expenseMatch[2] ? expenseCategories[expenseMatch[2]] : 'other';
    return {
      type: 'expense',
      price: parseFloat(amount),
      product: category
    };
  }

  // Savings patterns: "இன்றைய சேமிப்பு 1000 ரூபாய்"
  const savingPattern = /(?:இன்றைய\s*)?சேமிப்பு\s*(\d+(?:\.\d+)?)\s*(?:ரூபாய்)?/;
  const savingMatch = cleanText.match(savingPattern);
  if (savingMatch) {
    return {
      type: 'saving',
      price: parseFloat(savingMatch[1])
    };
  }

  // Query patterns
  // Stock query: "அரிசி எவ்வளவு இருக்கு?"
  const stockQueryPattern = /(.+?)\s*எவ்வளவு\s*இருக்கு\??/;
  const stockQueryMatch = cleanText.match(stockQueryPattern);
  if (stockQueryMatch) {
    return {
      type: 'query',
      queryType: 'stock',
      product: stockQueryMatch[1].trim()
    };
  }

  // Price query: "அரிசி எவ்வளவு விலைக்கு வாங்கினோம்?"
  const priceQueryPattern = /(.+?)\s*எவ்வளவு\s*விலைக்கு\s*வாங்கினோம்\??/;
  const priceQueryMatch = cleanText.match(priceQueryPattern);
  if (priceQueryMatch) {
    return {
      type: 'query',
      queryType: 'price',
      product: priceQueryMatch[1].trim()
    };
  }

  // Profit query: "இன்றைய லாபம் என்ன?"
  const profitQueryPattern = /(?:இன்றைய\s*)?லாபம்\s*என்ன\??/;
  if (profitQueryPattern.test(cleanText)) {
    return {
      type: 'query',
      queryType: 'profit'
    };
  }

  // Total expenses query
  const expenseQueryPattern = /மொத்த\s*செலவு\s*என்ன\??/;
  if (expenseQueryPattern.test(cleanText)) {
    return {
      type: 'query',
      queryType: 'expense'
    };
  }

  // Total savings query
  const savingsQueryPattern = /மொத்த\s*சேமிப்பு\s*என்ன\??/;
  if (savingsQueryPattern.test(cleanText)) {
    return {
      type: 'query',
      queryType: 'savings'
    };
  }

  return null;
}

export function formatTamilCurrency(amount: number): string {
  return `${amount.toLocaleString('ta-IN')} ரூபாய்`;
}

export function formatTamilQuantity(quantity: number, unit: string): string {
  return `${quantity} ${unit}`;
}

export function getTamilDate(date: Date = new Date()): string {
  const day = date.getDate();
  const month = tamilMonths[date.getMonth()];
  const year = date.getFullYear();
  return `${day} ${month} ${year}`;
}

export function getTamilDayName(date: Date = new Date()): string {
  const days = ['ஞாயிற்றுக்கிழமை', 'திங்கட்கிழமை', 'செவ்வாய்க்கிழமை', 'புதன்கிழமை', 'வியாழக்கிழமை', 'வெள்ளிக்கிழமை', 'சனிக்கிழமை'];
  return days[date.getDay()];
}

export function generateTamilResponse(command: TamilCommand, result?: unknown): string {
  switch (command.type) {
    case 'purchase':
      return `${command.product} ${command.quantity} ${formatTamilCurrency(command.price || 0)} வாங்கினோம். கையேடு பதிவு செய்யப்பட்டது.`;
    case 'sale':
      return `${command.product} ${command.quantity} விற்றோம். ${formatTamilCurrency(command.price || 0)}`;
    case 'expense':
      return `${formatTamilCurrency(command.price || 0)} செலவு பதிவு செய்யப்பட்டது.`;
    case 'saving':
      return `${formatTamilCurrency(command.price || 0)} சேமிப்பு பதிவு செய்யப்பட்டது.`;
    case 'query':
      if (result !== undefined) {
        return String(result);
      }
      return 'தகவல் கிடைக்கவில்லை.';
    default:
      return 'மன்னிக்கவும். புரிந்துகொள்ள முடியவில்லை.';
  }
}

export const tamilVoiceCommands = {
  purchase: 'வாங்கினேன்',
  sale: 'விற்றேன்',
  expense: 'செலவு',
  saving: 'சேமிப்பு',
  stock: 'இருப்பு',
  price: 'விலை',
  profit: 'லாபம்',
  loss: 'நஷ்டம்',
  today: 'இன்று',
  yesterday: 'நேற்று',
  month: 'மாதம்',
  week: 'வாரம்',
  total: 'மொத்தம்',
  amount: 'தொகை',
  quantity: 'அளவு',
  lowStock: 'குறைந்த இருப்பு',
  addProduct: 'பொருள் சேர்க்க',
  addStock: 'இஇஇருப்பு சேர்',
  removeStock: 'இருப்பு குறை',
  viewReport: 'அறிக்கை பார்',
  exportReport: 'அறிக்கை ஏற்றுமதி'
};

export const expenseCategoriesTamil = [
  'மின்சாரம்',
  'நீர்',
  'வாடகை',
  'போக்குவரத்து',
  'உணவு',
  'பிற'
];

export const commonProductsTamil = [
  'அரிசி',
  'பருப்பு',
  'எண்ணெய்',
  'சர்க்கரை',
  'உப்பு',
  'மிளகாய்',
  'பால்',
  'முட்டை',
  'தேங்காய்',
  'பயறு',
  'பட்டாணி',
  'கடலை'
];
