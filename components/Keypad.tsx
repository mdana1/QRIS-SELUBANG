import React from 'react';
import { Delete } from 'lucide-react';

interface KeypadProps {
  onKeyPress: (key: string) => void;
  onDelete: () => void;
  onClear: () => void;
  onDone: () => void;
}

const Keypad: React.FC<KeypadProps> = ({ onKeyPress, onDelete }) => {
  const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '000', '0'];

  return (
    <div className="bg-white px-6 pb-6 pt-2">
      <div className="grid grid-cols-3 gap-y-6 gap-x-8">
        {keys.map((key) => (
          <button
            key={key}
            onClick={() => onKeyPress(key)}
            className="text-2xl font-semibold text-gray-900 active:text-gray-500 flex items-center justify-center transition-colors h-12"
          >
            {key}
          </button>
        ))}
        
        {/* Backspace Key */}
        <button
          onClick={onDelete}
          className="text-2xl font-semibold text-gray-900 active:text-gray-500 flex items-center justify-center transition-colors h-12"
        >
          <Delete className="w-7 h-7 text-gray-800" />
        </button>
      </div>
    </div>
  );
};

export default Keypad;