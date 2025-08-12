import { useState, useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { MessageCircle, Send, Loader2, X, Lightbulb, RotateCcw } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { apiClient, ChatMessage } from "@/lib/api";

interface ChatbotProps {
  isOpen: boolean;
  onClose: () => void;
  cityId?: number;
  cityName?: string;
}

const Chatbot = ({ isOpen, onClose, cityId, cityName }: ChatbotProps) => {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputMessage, setInputMessage] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(true);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const { toast } = useToast();

  // Load chat history and suggestions when component mounts
  useEffect(() => {
    if (isOpen) {
      loadChatHistory();
      loadSuggestions();
    }
  }, [isOpen, cityId]);

  // Scroll to bottom when new messages are added
  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  const startNewConversation = async () => {
    try {
      // Clear server-side chat history for authenticated users
      await apiClient.clearChatHistory();
    } catch (error) {
      console.log("Could not clear server history (user may not be authenticated):", error);
    }

    // Clear current messages and show welcome message
    setMessages([
      {
        role: 'assistant',
        content: `Nouvelle conversation démarrée ! 🆕 ${
          cityName ? `Je vois que vous consultez la météo de ${cityName}.` : ''
        } Comment puis-je vous aider aujourd'hui ?`,
        timestamp: new Date().toISOString(),
      },
    ]);
    setShowSuggestions(true);
    setInputMessage("");

    toast({
      title: "Nouvelle conversation",
      description: "Une nouvelle conversation a été démarrée.",
    });
  };

  const loadChatHistory = async () => {
    try {
      const history = await apiClient.getChatHistory(10);
      if (history.length > 0) {
        setMessages(history);
        setShowSuggestions(false);
      } else {
        // Add welcome message if no history
        setMessages([
          {
            role: 'assistant',
            content: `Bonjour ! 👋 Je suis votre assistant météo intelligent. ${
              cityName ? `Je vois que vous consultez la météo de ${cityName}.` : ''
            } Comment puis-je vous aider aujourd'hui ?`,
            timestamp: new Date().toISOString(),
          },
        ]);
      }
    } catch (error) {
      console.error("Failed to load chat history:", error);
      // Add welcome message on error
      setMessages([
        {
          role: 'assistant',
          content: "Bonjour ! 👋 Je suis votre assistant météo. Comment puis-je vous aider ?",
          timestamp: new Date().toISOString(),
        },
      ]);
    }
  };

  const loadSuggestions = async () => {
    try {
      const suggestions = await apiClient.getChatSuggestions(cityId);
      setSuggestions(suggestions.slice(0, 6)); // Limit to 6 suggestions
    } catch (error) {
      console.error("Failed to load suggestions:", error);
      // Fallback suggestions
      setSuggestions([
        "Quel temps fait-il aujourd'hui ?",
        "Dois-je prendre un parapluie ?",
        "Comment m'habiller aujourd'hui ?",
        "Y a-t-il des alertes météo ?",
      ]);
    }
  };

  const sendMessage = async (message: string) => {
    if (!message.trim() || isLoading) return;

    const userMessage: ChatMessage = {
      role: 'user',
      content: message.trim(),
      timestamp: new Date().toISOString(),
    };

    // Add user message to chat
    setMessages(prev => [...prev, userMessage]);
    setInputMessage("");
    setShowSuggestions(false);
    setIsLoading(true);

    try {
      const response = await apiClient.sendChatMessage(message.trim(), cityId);
      
      const assistantMessage: ChatMessage = {
        role: 'assistant',
        content: response.response,
        timestamp: new Date().toISOString(),
      };

      setMessages(prev => [...prev, assistantMessage]);
    } catch (error) {
      console.error("Failed to send message:", error);
      
      const errorMessage: ChatMessage = {
        role: 'assistant',
        content: "Désolé, je rencontre des difficultés techniques. Pouvez-vous réessayer votre question ? 🤖",
        timestamp: new Date().toISOString(),
      };

      setMessages(prev => [...prev, errorMessage]);
      
      toast({
        title: "Erreur de chat",
        description: "Impossible d'envoyer le message. Veuillez réessayer.",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    sendMessage(inputMessage);
  };

  const handleSuggestionClick = (suggestion: string) => {
    sendMessage(suggestion);
  };

  const formatTime = (timestamp: string) => {
    return new Date(timestamp).toLocaleTimeString('fr-FR', {
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/50 flex items-end justify-end p-4 z-50 md:items-center md:justify-center">
      <Card className="w-full max-w-md h-[80vh] md:h-[600px] flex flex-col overflow-hidden">
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <MessageCircle className="w-5 h-5 text-primary" />
              <CardTitle className="text-lg">Assistant Météo</CardTitle>
            </div>
            <div className="flex items-center gap-1">
              <Button
                variant="ghost"
                size="sm"
                onClick={startNewConversation}
                title="Nouvelle conversation"
              >
                <RotateCcw className="w-4 h-4" />
              </Button>
              <Button variant="ghost" size="sm" onClick={onClose}>
                <X className="w-4 h-4" />
              </Button>
            </div>
          </div>
          {cityName && (
            <p className="text-sm text-muted-foreground">
              📍 {cityName}
            </p>
          )}
        </CardHeader>

        <CardContent className="flex-1 flex flex-col p-0 overflow-hidden">
          {/* Messages Area */}
          <ScrollArea className="flex-1 px-4 h-0">
            <div className="space-y-4 pb-4 min-h-0">
              {messages.map((message, index) => (
                <div
                  key={index}
                  className={`flex ${
                    message.role === 'user' ? 'justify-end' : 'justify-start'
                  }`}
                >
                  <div
                    className={`max-w-[80%] rounded-lg px-3 py-2 ${
                      message.role === 'user'
                        ? 'bg-primary text-primary-foreground'
                        : 'bg-muted'
                    }`}
                  >
                    <p className="text-sm whitespace-pre-wrap">{message.content}</p>
                    {message.timestamp && (
                      <p className={`text-xs mt-1 ${
                        message.role === 'user' 
                          ? 'text-primary-foreground/70' 
                          : 'text-muted-foreground'
                      }`}>
                        {formatTime(message.timestamp)}
                      </p>
                    )}
                  </div>
                </div>
              ))}
              
              {isLoading && (
                <div className="flex justify-start">
                  <div className="bg-muted rounded-lg px-3 py-2">
                    <div className="flex items-center gap-2">
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span className="text-sm">Assistant réfléchit...</span>
                    </div>
                  </div>
                </div>
              )}
              
              <div ref={messagesEndRef} />
            </div>
          </ScrollArea>

          {/* Suggestions */}
          {showSuggestions && suggestions.length > 0 && (
            <div className="px-4 py-2 border-t">
              <div className="flex items-center gap-2 mb-2">
                <Lightbulb className="w-4 h-4 text-muted-foreground" />
                <span className="text-xs text-muted-foreground">Suggestions:</span>
              </div>
              <div className="flex flex-wrap gap-2">
                {suggestions.map((suggestion, index) => (
                  <Button
                    key={index}
                    variant="outline"
                    size="sm"
                    className="text-xs h-auto py-1 px-2"
                    onClick={() => handleSuggestionClick(suggestion)}
                  >
                    {suggestion}
                  </Button>
                ))}
              </div>
            </div>
          )}

          {/* Input Area */}
          <div className="p-4 border-t">
            <form onSubmit={handleSubmit} className="flex gap-2">
              <Input
                value={inputMessage}
                onChange={(e) => setInputMessage(e.target.value)}
                placeholder="Posez votre question météo..."
                disabled={isLoading}
                className="flex-1"
              />
              <Button 
                type="submit" 
                size="icon" 
                disabled={!inputMessage.trim() || isLoading}
              >
                {isLoading ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Send className="w-4 h-4" />
                )}
              </Button>
            </form>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default Chatbot;
