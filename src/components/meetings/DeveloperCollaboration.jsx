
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

  const updateCode = (value) => {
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

  const handleLanguageChange = (event) => {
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
      setOutput('SQL execution is not available yet. It requires a separate restricted database sandbox.')
      return
    }

    try {
      setRunning(true)
      setOutput('Connecting to secure execution service...')

      const token = await getToken()

      if (!token) {
        throw new Error('Authentication token unavailable. Please sign in again.')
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
    <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-3">
      <div className="bg-slate-950 w-full max-w-6xl h-[90vh] rounded-2xl overflow-hidden shadow-2xl flex flex-col">

        <div className="flex items-center justify-between p-4 border-b border-slate-800">
          <div className="flex items-center gap-3">
            <div className="bg-indigo-600 p-2 rounded-lg">
              <Code2 size={22} className="text-white" />
            </div>

            <div>
              <h2 className="text-white font-semibold text-lg">
                Developer Collaboration
              </h2>

              <p className="text-slate-400 text-xs">
                Collaborative coding workspace
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="text-slate-400 hover:text-white p-2"
            aria-label="Close editor"
          >
            <X size={23} />
          </button>
        </div>

        <div className="bg-slate-900 border-b border-slate-800 p-3 flex flex-wrap items-center justify-between gap-3">

          <div className="flex items-center gap-3">
            <select
              value={language}
              onChange={handleLanguageChange}
              className="bg-slate-800 text-white px-3 py-2 rounded-lg outline-none border border-slate-700"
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
              onClick={handleReset}
              className="flex items-center gap-2 px-3 py-2 text-sm text-slate-300 hover:bg-slate-800 rounded-lg"
            >
              <RotateCcw size={16} />
              Reset
            </button>

            <button
              onClick={handleClear}
              className="flex items-center gap-2 px-3 py-2 text-sm text-slate-300 hover:bg-slate-800 rounded-lg"
            >
              <Trash2 size={16} />
              Clear
            </button>

            <button
              onClick={handleCopy}
              className="flex items-center gap-2 px-3 py-2 text-sm text-slate-300 hover:bg-slate-800 rounded-lg"
            >
              <Copy size={16} />
              Copy
            </button>

            <button
              onClick={handleDownload}
              className="flex items-center gap-2 px-3 py-2 text-sm text-slate-300 hover:bg-slate-800 rounded-lg"
            >
              <Download size={16} />
              Download
            </button>

            <button
              onClick={handleRun}
              disabled={running}
              className="flex items-center gap-2 px-4 py-2 text-sm bg-green-600 hover:bg-green-700 disabled:opacity-50 text-white rounded-lg"
            >
              <Play size={16} />
              {running ? 'Running...' : 'Run'}
            </button>

          </div>
        </div>

        <div className="flex-1 min-h-0">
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

        <div className="h-36 shrink-0 bg-black border-t border-slate-800 p-4 overflow-y-auto">
          <div className="flex items-center gap-2 text-slate-300 mb-3">
            <Terminal size={17} />
            <h3 className="text-sm font-semibold">Output</h3>
          </div>

          <pre className="text-sm text-green-400 whitespace-pre-wrap">
            {output}
          </pre>
        </div>

      </div>
    </div>
  )
}

export default DeveloperCollaboration
