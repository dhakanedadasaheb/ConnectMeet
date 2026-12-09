
import {
  BarChart3,
  Hand,
  Plus,
  Send,
  Smile,
  X
} from 'lucide-react'
import { useEffect, useState } from 'react'
import toast from 'react-hot-toast'

const reactions = ['👍', '❤️', '😂', '👏', '🎉', '🔥', '😮', '🙌']

const MeetingInteractions = ({
  onClose,
  onSendReaction,
  onUpdateHand,
  sharedHandRaised = false,
  sharedPoll = null,
  onUpdatePoll,
  raisedHands = [],
  recentReactions = []
}) => {
  const [handRaised, setHandRaised] = useState(sharedHandRaised)
  const [activeTab, setActiveTab] = useState('reactions')
  const [pollQuestion, setPollQuestion] = useState('')
  const [pollOptions, setPollOptions] = useState(['', ''])
  const [poll, setPoll] = useState(sharedPoll)
  const [selectedVote, setSelectedVote] = useState(null)

  useEffect(() => {
    setHandRaised(sharedHandRaised)
  }, [sharedHandRaised])

  useEffect(() => {
    setPoll(sharedPoll)
    setSelectedVote(null)
  }, [sharedPoll])

  const handleClose = () => {
    onClose?.()
  }

  const handleReaction = emoji => {
    if (typeof onSendReaction !== 'function') {
      toast.error('Reaction service is unavailable')
      return
    }

    const sent = onSendReaction(emoji)

    if (sent === false) {
      toast.error('Unable to send reaction. Check your connection.')
      return
    }

    toast.success(`You reacted ${emoji}`)
  }

  const handleRaiseHand = () => {
    const nextValue = !handRaised

    setHandRaised(nextValue)

    const sent = onUpdateHand?.(nextValue)

    if (sent === false) {
      setHandRaised(!nextValue)
      toast.error('Unable to update hand. Check your connection.')
      return
    }

    toast.success(nextValue ? 'Hand raised' : 'Hand lowered')
  }

  const addOption = () => {
    if (pollOptions.length < 5) {
      setPollOptions(previous => [...previous, ''])
    }
  }

  const updateOption = (index, value) => {
    setPollOptions(previous =>
      previous.map((option, i) => i === index ? value : option)
    )
  }

  const createPoll = () => {
    const validOptions = pollOptions
      .map(option => option.trim())
      .filter(Boolean)

    if (!pollQuestion.trim()) {
      toast.error('Enter a poll question')
      return
    }

    if (validOptions.length < 2) {
      toast.error('Enter at least two options')
      return
    }

    const newPoll = {
      id: `${Date.now()}`,
      question: pollQuestion.trim(),
      options: validOptions,
      votes: validOptions.map(() => 0),
      closed: false,
      voters: []
    }

    const sent = onUpdatePoll?.(newPoll)

    if (sent === false) {
      toast.error('Unable to share poll. Check your connection.')
      return
    }

    setPoll(newPoll)
    setSelectedVote(null)
    setPollQuestion('')
    setPollOptions(['', ''])
    toast.success('Poll created')
  }

  const votePoll = () => {
    if (selectedVote === null || !poll) {
      toast.error('Please select an option')
      return
    }

    if (poll.closed) {
      toast.error('This poll is closed')
      return
    }

    const newPoll = {
      ...poll,
      votes: poll.votes.map((count, index) =>
        index === selectedVote ? count + 1 : count
      )
    }

    const sent = onUpdatePoll?.(newPoll)

    if (sent === false) {
      toast.error('Unable to submit vote. Check your connection.')
      return
    }

    setPoll(newPoll)
    setSelectedVote(null)
    toast.success('Vote submitted')
  }

  const closePoll = () => {
    if (!poll) return

    const newPoll = { ...poll, closed: true }
    const sent = onUpdatePoll?.(newPoll)

    if (sent === false) {
      toast.error('Unable to close poll. Check your connection.')
      return
    }

    setPoll(newPoll)
    toast.success('Poll closed')
  }

  const totalVotes = poll
    ? poll.votes.reduce((total, count) => total + count, 0)
    : 0

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="flex max-h-[90vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">

        <div className="flex items-center justify-between bg-slate-900 p-5 text-white">
          <div>
            <h2 className="text-lg font-semibold">Meeting Interactions</h2>
            <p className="text-xs text-slate-400">
              Reactions, hand raising and polls
            </p>
          </div>

          <button
            type="button"
            onClick={handleClose}
            className="rounded-lg p-2 hover:bg-slate-700"
            aria-label="Close interactions"
            title="Close interactions"
          >
            <X size={22} />
          </button>
        </div>

        <div className="flex border-b">
          <button
            type="button"
            onClick={() => setActiveTab('reactions')}
            className={`flex-1 p-3 text-sm font-medium ${
              activeTab === 'reactions'
                ? 'border-b-2 border-indigo-600 text-indigo-600'
                : 'text-slate-500'
            }`}
          >
            <Smile size={17} className="mr-2 inline" />
            Reactions
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('polls')}
            className={`flex-1 p-3 text-sm font-medium ${
              activeTab === 'polls'
                ? 'border-b-2 border-indigo-600 text-indigo-600'
                : 'text-slate-500'
            }`}
          >
            <BarChart3 size={17} className="mr-2 inline" />
            Polls
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5">
          {activeTab === 'reactions' && (
            <div className="space-y-6">
              <section>
                <h3 className="mb-3 font-semibold text-slate-800">
                  Raise Hand
                </h3>

                <button
                  type="button"
                  onClick={handleRaiseHand}
                  className={`flex w-full items-center justify-center gap-3 rounded-xl p-4 font-medium ${
                    handRaised
                      ? 'bg-amber-100 text-amber-700'
                      : 'bg-indigo-50 text-indigo-700'
                  }`}
                >
                  <Hand size={22} />
                  {handRaised ? 'Lower Hand' : 'Raise Hand'}
                </button>

                <div className="mt-4">
                  <h4 className="mb-2 text-sm font-semibold text-slate-700">
                    Participants with raised hands ({raisedHands.length})
                  </h4>

                  {raisedHands.length === 0 ? (
                    <p className="text-sm text-slate-400">
                      No hands raised yet.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {raisedHands.map(participant => (
                        <div
                          key={participant.userId}
                          className="flex items-center gap-3 rounded-lg bg-amber-50 p-3"
                        >
                          <Hand size={18} className="text-amber-600" />
                          <span className="text-sm font-medium text-slate-700">
                            {participant.name}
                          </span>
                          <span className="ml-auto text-xs text-amber-700">
                            Raised hand
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </section>

              <section>
                <h3 className="mb-3 font-semibold text-slate-800">
                  Send a Reaction
                </h3>

                <div className="grid grid-cols-4 gap-3">
                  {reactions.map(emoji => (
                    <button
                      type="button"
                      key={emoji}
                      onClick={() => handleReaction(emoji)}
                      aria-label={`Send ${emoji} reaction`}
                      className="rounded-xl bg-slate-100 p-4 text-3xl transition hover:bg-indigo-100"
                    >
                      {emoji}
                    </button>
                  ))}
                </div>
              </section>

              <section>
                <h3 className="mb-3 font-semibold text-slate-800">
                  Recent Meeting Reactions
                </h3>

                {recentReactions.length === 0 ? (
                  <p className="text-sm text-slate-400">
                    No reactions yet.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {recentReactions.slice(-10).reverse().map((reaction, index) => (
                      <div
                        key={reaction.id || `${reaction.userId || 'reaction'}-${index}`}
                        className="flex items-center gap-3 rounded-lg bg-slate-50 p-3"
                      >
                        <span className="text-2xl">{reaction.emoji}</span>
                        <span className="text-sm text-slate-700">
                          {reaction.name || 'Participant'}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>
          )}

          {activeTab === 'polls' && (
            <div className="space-y-6">
              <section>
                <h3 className="mb-3 font-semibold text-slate-800">
                  Create a Poll
                </h3>

                <input
                  value={pollQuestion}
                  onChange={e => setPollQuestion(e.target.value)}
                  placeholder="Enter your question"
                  className="w-full rounded-lg border px-4 py-3 outline-none focus:border-indigo-500"
                />

                <div className="mt-3 space-y-2">
                  {pollOptions.map((option, index) => (
                    <input
                      key={index}
                      value={option}
                      onChange={e => updateOption(index, e.target.value)}
                      placeholder={`Option ${index + 1}`}
                      className="w-full rounded-lg border px-4 py-2 outline-none focus:border-indigo-500"
                    />
                  ))}
                </div>

                <div className="mt-3 flex flex-wrap gap-2">
                  {pollOptions.length < 5 && (
                    <button
                      type="button"
                      onClick={addOption}
                      className="flex items-center gap-1 text-sm text-indigo-600"
                    >
                      <Plus size={16} />
                      Add option
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={createPoll}
                    className="ml-auto rounded-lg bg-indigo-600 px-4 py-2 text-sm text-white"
                  >
                    Create Poll
                  </button>
                </div>
              </section>

              {poll && (
                <section className="rounded-xl border p-4">
                  <div className="mb-4 flex items-start justify-between gap-3">
                    <div>
                      <h3 className="font-semibold text-slate-800">
                        {poll.question}
                      </h3>
                      <p className="mt-1 text-xs text-slate-400">
                        {totalVotes} votes
                      </p>
                    </div>

                    <span
                      className={`rounded-full px-2 py-1 text-xs ${
                        poll.closed
                          ? 'bg-slate-100 text-slate-500'
                          : 'bg-green-100 text-green-700'
                      }`}
                    >
                      {poll.closed ? 'Closed' : 'Active'}
                    </span>
                  </div>

                  {!poll.closed && (
                    <>
                      {poll.options.map((option, index) => (
                        <label
                          key={index}
                          className="mb-2 flex cursor-pointer items-center gap-3 rounded-lg border p-3"
                        >
                          <input
                            type="radio"
                            name="meeting-poll"
                            checked={selectedVote === index}
                            onChange={() => setSelectedVote(index)}
                          />
                          <span className="text-sm text-slate-700">
                            {option}
                          </span>
                        </label>
                      ))}

                      <button
                        type="button"
                        onClick={votePoll}
                        className="mt-2 w-full rounded-lg bg-indigo-600 py-2 text-white"
                      >
                        <Send size={16} className="mr-2 inline" />
                        Submit Vote
                      </button>
                    </>
                  )}

                  <div className="mt-4 space-y-3">
                    {poll.options.map((option, index) => {
                      const percentage = totalVotes
                        ? Math.round((poll.votes[index] / totalVotes) * 100)
                        : 0

                      return (
                        <div key={index}>
                          <div className="mb-1 flex justify-between text-sm">
                            <span className="text-slate-700">{option}</span>
                            <span className="text-slate-500">
                              {percentage}%
                            </span>
                          </div>

                          <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                            <div
                              className="h-full rounded-full bg-indigo-500"
                              style={{ width: `${percentage}%` }}
                            />
                          </div>
                        </div>
                      )
                    })}
                  </div>

                  {!poll.closed && (
                    <button
                      type="button"
                      onClick={closePoll}
                      className="mt-4 text-sm text-red-600 hover:underline"
                    >
                      Close Poll
                    </button>
                  )}
                </section>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

export default MeetingInteractions
