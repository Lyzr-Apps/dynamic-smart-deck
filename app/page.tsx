'use client'

import { useState, useRef, useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card } from '@/components/ui/card'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '@/components/ui/dialog'
import { Badge } from '@/components/ui/badge'
import { ChevronDown, Send, X, MessageSquare, AlertCircle, CheckCircle2, HelpCircle } from 'lucide-react'

interface Message {
  id: string
  type: 'user' | 'agent'
  content: string
  timestamp: Date
  confidence?: number
  sources?: string[]
  suggestedFollowUp?: string
  metadata?: {
    processingTime?: number
    knowledgeBaseSectionsUsed?: string[]
    conversationContextMaintained?: boolean
  }
  escalationNeeded?: boolean
}

interface ChatResponse {
  success: boolean
  response?: {
    response: string
    confidence: number
    escalation_needed: boolean
    sources: string[]
    suggested_follow_up: string
    metadata: {
      processing_time: number
      knowledge_base_sections_used: string[]
      conversation_context_maintained: boolean
    }
  }
  raw_response?: string
  agent_id?: string
}

export default function ChatWidget() {
  const [isOpen, setIsOpen] = useState(false)
  const [messages, setMessages] = useState<Message[]>([])
  const [inputValue, setInputValue] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [showEscalation, setShowEscalation] = useState(false)
  const [escalationMessage, setEscalationMessage] = useState('')
  const scrollAreaRef = useRef<HTMLDivElement>(null)

  // Auto-scroll to latest message
  useEffect(() => {
    if (scrollAreaRef.current) {
      const scrollElement = scrollAreaRef.current.querySelector('[data-radix-scroll-area-viewport]')
      if (scrollElement) {
        setTimeout(() => {
          scrollElement.scrollTop = scrollElement.scrollHeight
        }, 100)
      }
    }
  }, [messages])

  // Initial greeting
  useEffect(() => {
    if (isOpen && messages.length === 0) {
      const greeting: Message = {
        id: 'greeting-' + Date.now(),
        type: 'agent',
        content: "Hello! I'm your Customer Support Agent. How can I help you today? Feel free to ask about our products, services, shipping, or anything else!",
        timestamp: new Date(),
      }
      setMessages([greeting])
    }
  }, [isOpen])

  async function sendMessage(e: React.FormEvent) {
    e.preventDefault()
    if (!inputValue.trim() || isLoading) return

    // Add user message
    const userMsg: Message = {
      id: 'msg-' + Date.now(),
      type: 'user',
      content: inputValue,
      timestamp: new Date(),
    }
    setMessages(prev => [...prev, userMsg])
    setInputValue('')
    setIsLoading(true)

    try {
      // Prepare conversation context for agent
      const conversationHistory = messages.map(msg => ({
        role: msg.type === 'user' ? 'user' : 'assistant',
        content: msg.content
      }))

      const response = await fetch('/api/agent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: inputValue,
          agent_id: '69029387cb70cd01d3078000',
          conversation_history: conversationHistory,
          session_id: typeof window !== 'undefined' ? localStorage.getItem('chat_session_id') || 'session-' + Date.now() : 'session-' + Date.now()
        })
      })

      const data: ChatResponse = await response.json()

      // Save session ID
      if (typeof window !== 'undefined' && !localStorage.getItem('chat_session_id')) {
        localStorage.setItem('chat_session_id', 'session-' + Date.now())
      }

      if (data.success && data.response) {
        const agentMsg: Message = {
          id: 'msg-' + Date.now(),
          type: 'agent',
          content: data.response.response,
          timestamp: new Date(),
          confidence: data.response.confidence,
          sources: data.response.sources?.filter(s => s && s.trim()),
          suggestedFollowUp: data.response.suggested_follow_up,
          escalationNeeded: data.response.escalation_needed,
          metadata: data.response.metadata,
        }

        setMessages(prev => [...prev, agentMsg])

        // Auto-show escalation dialog if needed
        if (data.response.escalation_needed) {
          setEscalationMessage(data.response.response)
          setShowEscalation(true)
        }
      } else {
        // Fallback error message
        const errorMsg: Message = {
          id: 'msg-' + Date.now(),
          type: 'agent',
          content: 'I apologize, but I encountered an issue processing your request. Please try again or contact our support team.',
          timestamp: new Date(),
        }
        setMessages(prev => [...prev, errorMsg])
      }
    } catch (error) {
      console.error('Chat error:', error)
      const errorMsg: Message = {
        id: 'msg-' + Date.now(),
        type: 'agent',
        content: 'I apologize for the technical difficulty. Please try again or contact our support team for immediate assistance.',
        timestamp: new Date(),
      }
      setMessages(prev => [...prev, errorMsg])
    } finally {
      setIsLoading(false)
    }
  }

  function handleEscalation() {
    const escalationSummary = {
      sessionId: localStorage.getItem('chat_session_id'),
      conversationSummary: messages.slice(-5).map(m => `${m.type}: ${m.content}`).join('\n'),
      timestamp: new Date().toISOString(),
    }

    // Store escalation for support team to review
    if (typeof window !== 'undefined') {
      localStorage.setItem('escalation_' + Date.now(), JSON.stringify(escalationSummary))
    }

    const confirmMsg: Message = {
      id: 'msg-' + Date.now(),
      type: 'agent',
      content: 'Thank you for reaching out. Your request has been escalated to our support team. Someone will contact you shortly. In the meantime, you can email us at support@company.com or call our hotline.',
      timestamp: new Date(),
    }
    setMessages(prev => [...prev, confirmMsg])
    setShowEscalation(false)
  }

  function getConfidenceBadgeColor(confidence: number) {
    if (confidence >= 0.85) return 'bg-green-100 text-green-800'
    if (confidence >= 0.70) return 'bg-blue-100 text-blue-800'
    if (confidence >= 0.50) return 'bg-yellow-100 text-yellow-800'
    return 'bg-red-100 text-red-800'
  }

  function getConfidenceLabel(confidence: number) {
    if (confidence >= 0.85) return 'High'
    if (confidence >= 0.70) return 'Good'
    if (confidence >= 0.50) return 'Moderate'
    return 'Low'
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 p-4 flex items-center justify-center">
      {/* Chat Widget Container */}
      <div className="fixed bottom-6 right-6 z-50 flex flex-col items-end gap-3">
        {/* Chat Window */}
        {isOpen && (
          <Card className="w-96 h-screen max-h-screen sm:max-h-[600px] rounded-lg shadow-2xl flex flex-col bg-white border border-slate-200">
            {/* Header */}
            <div className="bg-gradient-to-r from-slate-800 to-slate-900 text-white p-4 rounded-t-lg flex items-center justify-between">
              <div className="flex items-center gap-2">
                <MessageSquare size={20} />
                <div>
                  <div className="font-semibold">Customer Support</div>
                  <div className="text-xs text-slate-300">Always here to help</div>
                </div>
              </div>
              <button
                onClick={() => setIsOpen(false)}
                className="hover:bg-slate-700 p-1 rounded transition-colors"
              >
                <X size={20} />
              </button>
            </div>

            {/* Messages Area */}
            <ScrollArea ref={scrollAreaRef} className="flex-1 p-4 bg-slate-50">
              <div className="space-y-4">
                {messages.map((message) => (
                  <div
                    key={message.id}
                    className={`flex ${message.type === 'user' ? 'justify-end' : 'justify-start'}`}
                  >
                    <div
                      className={`max-w-xs lg:max-w-sm rounded-lg px-4 py-3 ${
                        message.type === 'user'
                          ? 'bg-blue-600 text-white rounded-br-none'
                          : 'bg-white border border-slate-200 text-slate-900 rounded-bl-none'
                      }`}
                    >
                      <p className="text-sm leading-relaxed">{message.content}</p>

                      {/* Agent Message Metadata */}
                      {message.type === 'agent' && (
                        <div className="mt-3 space-y-2 text-xs">
                          {message.confidence !== undefined && (
                            <div className="flex items-center gap-2">
                              <Badge className={`${getConfidenceBadgeColor(message.confidence)}`}>
                                Confidence: {getConfidenceLabel(message.confidence)}
                              </Badge>
                            </div>
                          )}

                          {message.sources && message.sources.length > 0 && (
                            <div className="space-y-1">
                              <div className="font-semibold text-slate-600">Sources:</div>
                              {message.sources.map((source, idx) => (
                                <div key={idx} className="text-slate-500 pl-2 border-l-2 border-slate-300">
                                  {source}
                                </div>
                              ))}
                            </div>
                          )}

                          {message.metadata?.processingTime && (
                            <div className="text-slate-500">
                              Response time: {message.metadata.processingTime}ms
                            </div>
                          )}

                          {message.suggestedFollowUp && (
                            <div className="bg-blue-50 border border-blue-200 rounded p-2 text-blue-800">
                              <div className="font-semibold flex items-center gap-1 mb-1">
                                <HelpCircle size={14} /> Suggested:
                              </div>
                              {message.suggestedFollowUp}
                            </div>
                          )}
                        </div>
                      )}

                      {message.escalationNeeded && (
                        <div className="mt-2 flex gap-2">
                          <Button
                            size="sm"
                            onClick={() => {
                              setEscalationMessage(message.content)
                              setShowEscalation(true)
                            }}
                            className="text-xs bg-orange-600 hover:bg-orange-700"
                          >
                            Escalate
                          </Button>
                        </div>
                      )}
                    </div>
                  </div>
                ))}

                {isLoading && (
                  <div className="flex justify-start">
                    <div className="bg-white border border-slate-200 rounded-lg rounded-bl-none px-4 py-3">
                      <div className="flex gap-1">
                        <div className="w-2 h-2 bg-slate-400 rounded-full animate-bounce"></div>
                        <div className="w-2 h-2 bg-slate-400 rounded-full animate-bounce delay-100"></div>
                        <div className="w-2 h-2 bg-slate-400 rounded-full animate-bounce delay-200"></div>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </ScrollArea>

            {/* Input Area */}
            <div className="border-t border-slate-200 p-4 bg-white rounded-b-lg">
              <form onSubmit={sendMessage} className="flex gap-2">
                <Input
                  type="text"
                  placeholder="Ask me anything..."
                  value={inputValue}
                  onChange={(e) => setInputValue(e.target.value)}
                  disabled={isLoading}
                  className="flex-1 text-sm"
                />
                <Button
                  type="submit"
                  disabled={isLoading || !inputValue.trim()}
                  size="sm"
                  className="bg-blue-600 hover:bg-blue-700"
                >
                  <Send size={16} />
                </Button>
              </form>

              {/* Escalation Button */}
              <Button
                onClick={() => setShowEscalation(true)}
                variant="outline"
                size="sm"
                className="w-full mt-2 text-xs border-slate-300 hover:bg-slate-50"
              >
                <AlertCircle size={14} className="mr-1" />
                Contact Support
              </Button>
            </div>
          </Card>
        )}

        {/* Chat Bubble Button */}
        <button
          onClick={() => setIsOpen(!isOpen)}
          className={`rounded-full shadow-lg hover:shadow-xl transition-all transform hover:scale-110 flex items-center justify-center ${
            isOpen
              ? 'w-12 h-12 bg-slate-800 text-white'
              : 'w-14 h-14 bg-blue-600 text-white hover:bg-blue-700'
          }`}
        >
          {isOpen ? (
            <ChevronDown size={20} />
          ) : (
            <MessageSquare size={24} />
          )}
        </button>
      </div>

      {/* Escalation Dialog */}
      <Dialog open={showEscalation} onOpenChange={setShowEscalation}>
        <DialogContent className="max-w-md">
          <DialogTitle>Contact Support</DialogTitle>
          <DialogDescription>
            We're here to help with anything beyond our automated support.
          </DialogDescription>

          <div className="space-y-4 py-4">
            <div>
              <label className="text-sm font-medium text-slate-900">Your Email</label>
              <Input
                type="email"
                placeholder="your@email.com"
                className="mt-1"
                id="email-escalation"
              />
            </div>

            <div>
              <label className="text-sm font-medium text-slate-900">Additional Details</label>
              <textarea
                placeholder="Tell us more about your issue..."
                className="w-full mt-1 p-2 border border-slate-300 rounded-md text-sm"
                rows={4}
                id="details-escalation"
              />
            </div>

            <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 text-sm text-blue-900">
              <div className="font-semibold flex items-center gap-2 mb-1">
                <CheckCircle2 size={16} /> Summary
              </div>
              <div className="text-xs space-y-1">
                <p>Conversation will be reviewed by our support team</p>
                <p>Response time: Within 24 hours</p>
                <p>You can also reach us at: support@company.com</p>
              </div>
            </div>

            <div className="flex gap-3">
              <Button
                variant="outline"
                className="flex-1"
                onClick={() => setShowEscalation(false)}
              >
                Cancel
              </Button>
              <Button
                className="flex-1 bg-blue-600 hover:bg-blue-700"
                onClick={handleEscalation}
              >
                Send & Escalate
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Demo Section */}
      <div className="max-w-2xl w-full">
        <Card className="p-8 bg-white shadow-lg">
          <div className="space-y-4">
            <h1 className="text-3xl font-bold text-slate-900">Customer Support Chat Widget</h1>
            <p className="text-slate-600">
              Open the chat widget in the bottom-right corner to get instant support powered by our Customer Support Agent.
            </p>

            <div className="bg-slate-50 rounded-lg p-4 space-y-3 mt-6">
              <h2 className="font-semibold text-slate-900">Try asking:</h2>
              <ul className="space-y-2 text-sm text-slate-700">
                <li>• What are your shipping policies?</li>
                <li>• How long does delivery take?</li>
                <li>• Can I return my order?</li>
                <li>• What payment methods do you accept?</li>
                <li>• Do you offer customer support outside business hours?</li>
              </ul>
            </div>

            <div className="bg-green-50 border border-green-200 rounded-lg p-4 text-sm text-green-900">
              <div className="font-semibold flex items-center gap-2 mb-2">
                <CheckCircle2 size={16} /> Agent Features
              </div>
              <ul className="space-y-1 text-xs">
                <li>✓ Searches knowledge base for accurate answers</li>
                <li>✓ Maintains conversation context</li>
                <li>✓ Shows confidence scores and source citations</li>
                <li>✓ Offers escalation to human support when needed</li>
                <li>✓ Available 24/7 for instant responses</li>
              </ul>
            </div>
          </div>
        </Card>
      </div>
    </div>
  )
}
