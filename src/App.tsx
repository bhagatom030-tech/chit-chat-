import React, { useState, useEffect, useRef } from 'react';
import { socket } from './lib/socket';
import { Message, User, Conversation } from './types';
import { Send, Check, CheckCheck, Lock, Unlock, MessageSquare, Search, MoreVertical, Paperclip, Smile } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { format } from 'date-fns';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const MOCK_CURRENT_USER: User = {
  id: 'user-1',
  username: 'Om Bhagat',
  avatar: 'https://picsum.photos/seed/om/100/100'
};

const MOCK_CONVERSATIONS: Conversation[] = [
  {
    id: 'conv-1',
    name: 'Senior Architect',
    isGroup: false,
    participants: ['user-1', 'user-2'],
    lastMessage: {
      id: 'msg-1',
      conversationId: 'conv-1',
      senderId: 'user-2',
      text: 'Hey! How is the E2EE implementation going?',
      timestamp: new Date().toISOString(),
      status: 'read',
      encrypted: true
    }
  },
  {
    id: 'conv-2',
    name: 'Chit Chat Dev Team',
    isGroup: true,
    participants: ['user-1', 'user-2', 'user-3'],
    lastMessage: {
      id: 'msg-2',
      conversationId: 'conv-2',
      senderId: 'user-3',
      text: 'The Socket.io layer is ready!',
      timestamp: new Date().toISOString(),
      status: 'delivered',
      encrypted: false
    }
  }
];

export default function App() {
  const [conversations] = useState<Conversation[]>(MOCK_CONVERSATIONS);
  const [activeConversation, setActiveConversation] = useState<Conversation | null>(MOCK_CONVERSATIONS[0]);
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputText, setInputText] = useState('');
  const [isEncrypted, setIsEncrypted] = useState(true);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    socket.connect();
    
    if (activeConversation) {
      socket.emit('join_conversation', activeConversation.id);
      // Fetch initial messages from API
      fetch(`/api/messages/${activeConversation.id}`)
        .then(res => res.json())
        .then(data => setMessages(data));
    }

    socket.on('receive_message', (message: Message) => {
      if (message.conversationId === activeConversation?.id) {
        setMessages(prev => [...prev, message]);
      }
    });

    return () => {
      socket.off('receive_message');
      socket.disconnect();
    };
  }, [activeConversation]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSendMessage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputText.trim() || !activeConversation) return;

    const newMessage: Message = {
      id: crypto.randomUUID(),
      conversationId: activeConversation.id,
      senderId: MOCK_CURRENT_USER.id,
      text: inputText,
      timestamp: new Date().toISOString(),
      status: 'sent',
      encrypted: isEncrypted
    };

    socket.emit('send_message', newMessage);
    setInputText('');
  };

  return (
    <div className="flex h-screen bg-[#f0f2f5] font-sans text-[#111b21]">
      {/* Sidebar */}
      <div className="w-[400px] border-r border-[#d1d7db] flex flex-col bg-white">
        {/* Sidebar Header */}
        <div className="h-[60px] bg-[#f0f2f5] px-4 flex items-center justify-between">
          <img src={MOCK_CURRENT_USER.avatar} alt="Profile" className="w-10 h-10 rounded-full cursor-pointer" referrerPolicy="no-referrer" />
          <div className="flex gap-6 text-[#54656f]">
            <MessageSquare className="w-6 h-6 cursor-pointer" />
            <MoreVertical className="w-6 h-6 cursor-pointer" />
          </div>
        </div>

        {/* Search */}
        <div className="p-2">
          <div className="bg-[#f0f2f5] rounded-lg flex items-center px-3 py-1.5">
            <Search className="w-5 h-5 text-[#54656f] mr-4" />
            <input 
              type="text" 
              placeholder="Search or start new chat" 
              className="bg-transparent border-none outline-none text-sm w-full"
            />
          </div>
        </div>

        {/* Conversation List */}
        <div className="flex-1 overflow-y-auto">
          {conversations.map(conv => (
            <div 
              key={conv.id}
              onClick={() => setActiveConversation(conv)}
              className={cn(
                "flex items-center px-3 py-3 cursor-pointer hover:bg-[#f5f6f6] transition-colors border-b border-[#f0f2f5]",
                activeConversation?.id === conv.id && "bg-[#ebebeb]"
              )}
            >
              <div className="w-12 h-12 rounded-full bg-[#dfe5e7] flex items-center justify-center mr-3 overflow-hidden">
                {conv.isGroup ? (
                  <div className="grid grid-cols-2 gap-0.5">
                    <div className="w-5 h-5 bg-gray-400" />
                    <div className="w-5 h-5 bg-gray-500" />
                  </div>
                ) : (
                  <img src={`https://picsum.photos/seed/${conv.id}/100/100`} alt={conv.name} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                )}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex justify-between items-center mb-1">
                  <h3 className="font-medium truncate">{conv.name}</h3>
                  <span className="text-xs text-[#667781]">
                    {conv.lastMessage ? format(new Date(conv.lastMessage.timestamp), 'HH:mm') : ''}
                  </span>
                </div>
                <div className="flex items-center text-sm text-[#667781] truncate">
                  {conv.lastMessage?.senderId === MOCK_CURRENT_USER.id && (
                    <StatusIcon status={conv.lastMessage.status} className="mr-1 w-4 h-4" />
                  )}
                  <span className="truncate">{conv.lastMessage?.text}</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Main Chat Area */}
      <div className="flex-1 flex flex-col bg-[#efeae2] relative overflow-hidden">
        {/* Chat Background Pattern */}
        <div 
          className="absolute inset-0 opacity-[0.06] pointer-events-none"
          style={{ backgroundImage: 'url("https://www.transparenttextures.com/patterns/cubes.png")' }}
        />

        {activeConversation ? (
          <>
            {/* Chat Header */}
            <div className="h-[60px] bg-[#f0f2f5] px-4 flex items-center justify-between z-10 border-l border-[#d1d7db]">
              <div className="flex items-center cursor-pointer">
                <img 
                  src={`https://picsum.photos/seed/${activeConversation.id}/100/100`} 
                  alt={activeConversation.name} 
                  className="w-10 h-10 rounded-full mr-3"
                  referrerPolicy="no-referrer"
                />
                <div>
                  <h3 className="font-medium text-base leading-tight">{activeConversation.name}</h3>
                  <p className="text-xs text-[#667781]">online</p>
                </div>
              </div>
              <div className="flex items-center gap-6 text-[#54656f]">
                <button 
                  onClick={() => setIsEncrypted(!isEncrypted)}
                  className={cn(
                    "flex items-center gap-1 px-2 py-1 rounded transition-colors",
                    isEncrypted ? "text-green-600 bg-green-50" : "text-gray-400"
                  )}
                >
                  {isEncrypted ? <Lock className="w-4 h-4" /> : <Unlock className="w-4 h-4" />}
                  <span className="text-xs font-medium">{isEncrypted ? 'E2EE Active' : 'Unencrypted'}</span>
                </button>
                <Search className="w-5 h-5 cursor-pointer" />
                <MoreVertical className="w-5 h-5 cursor-pointer" />
              </div>
            </div>

            {/* Messages Area */}
            <div className="flex-1 overflow-y-auto p-6 space-y-2 z-10">
              <div className="flex justify-center mb-4">
                <span className="bg-[#d1f4ff] text-[#54656f] text-[11px] px-3 py-1 rounded-md uppercase tracking-wider font-medium shadow-sm">
                  Messages are end-to-end encrypted. No one outside of this chat, not even Chit Chat, can read or listen to them.
                </span>
              </div>

              <AnimatePresence initial={false}>
                {messages.map((msg, idx) => (
                  <ChatBubble 
                    key={msg.id} 
                    message={msg} 
                    isOwn={msg.senderId === MOCK_CURRENT_USER.id}
                    showTail={idx === 0 || messages[idx-1].senderId !== msg.senderId}
                  />
                ))}
              </AnimatePresence>
              <div ref={messagesEndRef} />
            </div>

            {/* Input Area */}
            <div className="min-h-[62px] bg-[#f0f2f5] px-4 py-2 flex items-center gap-4 z-10">
              <div className="flex gap-4 text-[#54656f]">
                <Smile className="w-6 h-6 cursor-pointer" />
                <Paperclip className="w-6 h-6 cursor-pointer" />
              </div>
              <form onSubmit={handleSendMessage} className="flex-1">
                <input 
                  type="text" 
                  value={inputText}
                  onChange={(e) => setInputText(e.target.value)}
                  placeholder="Type a message" 
                  className="w-full bg-white rounded-lg px-4 py-2.5 outline-none text-[15px]"
                />
              </form>
              <button 
                onClick={handleSendMessage}
                disabled={!inputText.trim()}
                className="bg-transparent border-none text-[#54656f] disabled:opacity-50"
              >
                <Send className="w-6 h-6" />
              </button>
            </div>
          </>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center text-center p-10">
            <div className="w-64 h-64 bg-gray-200 rounded-full flex items-center justify-center mb-8">
              <MessageSquare className="w-32 h-32 text-gray-400" />
            </div>
            <h1 className="text-3xl font-light text-[#41525d] mb-4">Chit Chat Web</h1>
            <p className="text-[#667781] max-w-md leading-relaxed">
              Send and receive messages without keeping your phone online.
              Use Chit Chat on up to 4 linked devices and 1 phone at the same time.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

function ChatBubble({ message, isOwn, showTail }: { message: Message, isOwn: boolean, showTail: boolean }) {
  return (
    <motion.div 
      initial={{ opacity: 0, y: 10, scale: 0.95 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      className={cn(
        "flex w-full mb-1",
        isOwn ? "justify-end" : "justify-start"
      )}
    >
      <div className={cn(
        "max-w-[65%] px-2.5 py-1.5 rounded-lg shadow-sm relative text-[14.2px] leading-tight",
        isOwn ? "bg-[#d9fdd3] rounded-tr-none" : "bg-white rounded-tl-none",
        !showTail && (isOwn ? "rounded-tr-lg" : "rounded-tl-lg")
      )}>
        {/* Tail */}
        {showTail && (
          <div className={cn(
            "absolute top-0 w-3 h-3",
            isOwn ? "right-[-8px] text-[#d9fdd3]" : "left-[-8px] text-white"
          )}>
            <svg viewBox="0 0 8 13" width="8" height="13">
              <path 
                fill="currentColor" 
                d={isOwn ? "M0 0.6c4.4 0 8 3 8 8V13L0 0.6z" : "M8 0.6c-4.4 0-8 3-8 8V13L8 0.6z"} 
              />
            </svg>
          </div>
        )}
        
        <div className="flex flex-col">
          <div className="flex items-center gap-1">
            {message.encrypted && <Lock className="w-3 h-3 text-[#667781] opacity-50" />}
            <p className="whitespace-pre-wrap break-words">{message.text}</p>
          </div>
          <div className="flex items-center justify-end gap-1 mt-1 -mr-1">
            <span className="text-[11px] text-[#667781] uppercase">
              {format(new Date(message.timestamp), 'HH:mm')}
            </span>
            {isOwn && <StatusIcon status={message.status} className="w-4 h-4" />}
          </div>
        </div>
      </div>
    </motion.div>
  );
}

function StatusIcon({ status, className }: { status: Message['status'], className?: string }) {
  switch (status) {
    case 'sent':
      return <Check className={cn("text-[#667781]", className)} />;
    case 'delivered':
      return <CheckCheck className={cn("text-[#667781]", className)} />;
    case 'read':
      return <CheckCheck className={cn("text-[#53bdeb]", className)} />;
    default:
      return null;
  }
}

function StatusIconSimple({ status, className }: { status: Message['status'], className?: string }) {
  switch (status) {
    case 'sent':
      return <Check className={cn("text-[#667781]", className)} />;
    case 'delivered':
      return <CheckCheck className={cn("text-[#667781]", className)} />;
    case 'read':
      return <CheckCheck className={cn("text-[#53bdeb]", className)} />;
    default:
      return null;
  }
}
