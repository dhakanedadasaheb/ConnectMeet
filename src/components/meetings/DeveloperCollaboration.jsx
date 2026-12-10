
import { useAuth } from '@clerk/react'
import Editor from '@monaco-editor/react'
import {
  Code2,
  Copy,
  Download,
  Play,
  RotateCcw,
  Terminal,
  Trash2,
  X
} from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import toast from 'react-hot-toast'

const API_URL = 'http://localhost:8080/api/developer/execute'

const codeExamples = {
  java: `public class Main {
    public static void main(String[] args) {
        System.out.println("Hello ConnectMeet!");
    }
}`,
  python: `print("Hello ConnectMeet!")`,
  cpp: `#include <iostream>
using namespace std;

int main() {
    cout << "Hello ConnectMeet!";
    return 0;
}`,
  javascript: `function greet() {
    console.log("Hello ConnectMeet!");
}

greet();`,
  sql: `SELECT *
FROM users
WHERE id = 1;`
}

const languageOptions = [
  { label: 'Java', value: 'java' },
  { label: 'Python', value: 'python' },
  { label: 'C++', value: 'cpp' },
  { label: 'JavaScript', value: 'javascript' },
  { label: 'SQL', value: 'sql' }
]

const extensions = {
  java: 'java',
  python: 'py',
  cpp: 'cpp',
  javascript: 'js',
  sql: 'sql'
}

const DeveloperCollaboration = ({
  onClose,
  sharedCode,
  onUpdateCode,
  sharedLanguage,
  onUpdateLanguage
}) => {
  const { getToken } = useAuth()

  const [language, setLanguage] = useState(sharedLanguage || 'java')
  const [code, setCode] = useState(sharedCode ?? codeExamples.java)
  const [output, setOutput] = useState('Your output will appear here.')
  const [running, setRunning] = useState(false)

  const editorTimer = useRef(null)
  const isRemoteUpdate = useRef(false)

  useEffect(() => {
    if (sharedLanguage && sharedLanguage !== language) {
      setLanguage(sharedLanguage)
    }
  }, [sharedLanguage, language])

  useEffect(() => {
    if (sharedCode !== undefined && sharedCode !== code) {
      isRemoteUpdate.current = true
      setCode(sharedCode)
    }
  }, [sharedCode, code])

  useEffect(() => {
    return () => clearTimeout(editorTimer.current)
  }, [])

  const updateCode = value => {
    setCode(value)
    setOutput('Code updated.')

    if (isRemoteUpdate.current) {
      isRemoteUpdate.current = false
      return
    }

    clearTimeout(editorTimer.current)

    editorTimer.current = setTimeout(() => {
      onUpdateCode?.(value)
    }, 150)
  }

  const handleLanguageChange = event => {
    const selectedLanguage = event.target.value

    setLanguage(selectedLanguage)
    setCode(codeExamples[selectedLanguage])
    setOutput('Language changed. Ready to edit your code.')

    onUpdateLanguage?.(selectedLanguage)
    onUpdateCode?.(codeExamples[selectedLanguage])
  }

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code)
      toast.success('Code copied!')
    } catch {
      toast.error('Unable to copy code')
    }
  }

  const handleDownload = () => {
    const blob = new Blob([code], {
      type: 'text/plain;charset=utf-8'
    })

    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')

    link.href = url
    link.download = `ConnectMeet-Code.${extensions[language]}`

    document.body.appendChild(link)
    link.click()
    link.remove()

    URL.revokeObjectURL(url)
    toast.success('Code downloaded!')
  }

  const handleClear = () => {
    updateCode('')
    setOutput('Editor cleared.')
  }

  const handleReset = () => {
    updateCode(codeExamples[language])
    setOutput('Sample code restored.')
  }

  const handleRun = async () => {
    if (!code.trim()) {
      toast.error('Please write some code first.')
      return
    }

    if (language === 'sql') {
      setOutput(
        'SQL execution is not available yet. It requires a separate restricted database sandbox.'
      )
      return
    }

    try {
      setRunning(true)
      setOutput('Connecting to secure execution service...')

      const token = await getToken()

      if (!token) {
        throw new Error(
          'Authentication token unavailable. Please sign in again.'
        )
      }

      const response = await fetch(API_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          language,
          code
        })
      })

      const result = await response.json()

      if (!response.ok) {
        throw new Error(
          result.message || result.error || 'Code execution failed.'
        )
      }

      setOutput(
        result.output ??
        result.stdout ??
        result.error ??
        'Program executed successfully. No output.'
      )

      if (result.success === false) {
        toast.error('Program execution failed.')
      } else {
        toast.success('Code executed successfully!')
      }
    } catch (error) {
      console.error('Code execution error:', error)

      setOutput(
        error.message === 'Failed to fetch'
          ? 'Cannot connect to the execution backend. Check that Spring Boot is running on port 8080.'
          : error.message
      )

      toast.error('Code execution failed.')
    } finally {
      setRunning(false)
    }
  }

  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/70 p-3">
      <div className="flex h-[90vh] max-h-[900px] w-full max-w-6xl flex-col overflow-hidden rounded-2xl border border-slate-700 bg-slate-950 shadow-2xl">

        <div className="flex shrink-0 items-center justify-between border-b border-slate-800 p-4">
          <div className="flex items-center gap-3">
            <div className="rounded-lg bg-indigo-600 p-2">
              <Code2 size={22} className="text-white" />
            </div>

            <div>
              <h2 className="text-lg font-semibold text-white">
                Developer Collaboration
              </h2>

              <p className="text-xs text-slate-400">
                Collaborative coding workspace
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-2 text-slate-400 hover:bg-slate-800 hover:text-white"
            aria-label="Close editor"
          >
            <X size={23} />
          </button>
        </div>

        <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-slate-800 bg-slate-900 p-3">
          <div className="flex items-center gap-3">
            <select
              value={language}
              onChange={handleLanguageChange}
              className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-white outline-none"
            >
              {languageOptions.map(item => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))}
            </select>

            <span className="text-xs text-slate-400">
              {language.toUpperCase()}
            </span>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleReset}
              className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-slate-300 hover:bg-slate-800"
            >
              <RotateCcw size={16} />
              Reset
            </button>

            <button
              type="button"
              onClick={handleClear}
              className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-slate-300 hover:bg-slate-800"
            >
              <Trash2 size={16} />
              Clear
            </button>

            <button
              type="button"
              onClick={handleCopy}
              className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-slate-300 hover:bg-slate-800"
            >
              <Copy size={16} />
              Copy
            </button>

            <button
              type="button"
              onClick={handleDownload}
              className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-slate-300 hover:bg-slate-800"
            >
              <Download size={16} />
              Download
            </button>

            <button
              type="button"
              onClick={handleRun}
              disabled={running}
              className="flex items-center gap-2 rounded-lg bg-green-600 px-4 py-2 text-sm text-white hover:bg-green-700 disabled:opacity-50"
            >
              <Play size={16} />
              {running ? 'Running...' : 'Run'}
            </button>
          </div>
        </div>

        <div className="min-h-0 flex-1">
          <Editor
            height="100%"
            language={language}
            theme="vs-dark"
            value={code}
            onChange={value => updateCode(value || '')}
            options={{
              fontSize: 14,
              minimap: { enabled: false },
              automaticLayout: true,
              scrollBeyondLastLine: false,
              wordWrap: 'on',
              padding: { top: 15 },
              suggestOnTriggerCharacters: true
            }}
          />
        </div>

        <div className="flex h-40 shrink-0 flex-col overflow-hidden border-t border-slate-800 bg-black p-4">
          <div className="mb-3 flex shrink-0 items-center gap-2 text-slate-300">
            <Terminal size={17} />
            <h3 className="text-sm font-semibold">Output</h3>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto">
            <pre className="whitespace-pre-wrap break-words text-sm text-green-400">
              {output}
            </pre>
          </div>
        </div>
      </div>
    </div>
  )
}

export default DeveloperCollaboration
