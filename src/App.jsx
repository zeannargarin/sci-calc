import { useCallback, useEffect, useMemo, useState } from 'react'
import './App.css'

const FUNCTION_NAMES = new Set([
  'sin',
  'cos',
  'tan',
  'asin',
  'acos',
  'atan',
  'sqrt',
  'cbrt',
  'ln',
  'log',
  'exp',
  'abs',
])

const BUTTON_ROWS = [
  [
    { label: 'AC', value: 'AC', variant: 'ghost' },
    { label: 'DEL', value: 'DEL', variant: 'ghost' },
    { label: 'Deg', value: 'MODE', variant: 'chip' },
    { label: '(', value: '(' },
    { label: ')', value: ')' },
  ],
  [
    { label: 'sin', value: 'sin(', variant: 'function' },
    { label: 'cos', value: 'cos(', variant: 'function' },
    { label: 'tan', value: 'tan(', variant: 'function' },
    { label: 'x²', value: '^2', variant: 'accent' },
    { label: 'xʸ', value: '^', variant: 'accent' },
  ],
  [
    { label: 'ln', value: 'ln(', variant: 'function' },
    { label: 'log', value: 'log(', variant: 'function' },
    { label: '√x', value: 'sqrt(', variant: 'function' },
    { label: 'π', value: 'pi', variant: 'chip' },
    { label: 'e', value: 'e', variant: 'chip' },
  ],
  [
    { label: '7', value: '7' },
    { label: '8', value: '8' },
    { label: '9', value: '9' },
    { label: '÷', value: '/', variant: 'operator' },
    { label: '%', value: '%', variant: 'operator' },
  ],
  [
    { label: '4', value: '4' },
    { label: '5', value: '5' },
    { label: '6', value: '6' },
    { label: '×', value: '*', variant: 'operator' },
    { label: '1/x', value: '1/(', variant: 'function' },
  ],
  [
    { label: '1', value: '1' },
    { label: '2', value: '2' },
    { label: '3', value: '3' },
    { label: '−', value: '-', variant: 'operator' },
    { label: 'x!', value: '!', variant: 'accent' },
  ],
  [
    { label: '0', value: '0' },
    { label: '.', value: '.' },
    { label: '±', value: '+/-', variant: 'chip' },
    { label: '+', value: '+', variant: 'operator' },
    { label: '=', value: '=', variant: 'equals' },
  ],
]

const PRECEDENCE = {
  'u-': 5,
  '^': 4,
  '!': 5,
  '*': 3,
  '/': 3,
  '%': 3,
  '+': 2,
  '-': 2,
}

const RIGHT_ASSOCIATIVE = new Set(['^', 'u-'])

function formatNumber(value) {
  if (!Number.isFinite(value)) {
    return 'Error'
  }

  const rounded = Number.parseFloat(value.toPrecision(12))

  if (Object.is(rounded, -0)) {
    return '0'
  }

  return String(rounded)
}

function tokenize(expression) {
  const tokens = []
  let index = 0

  while (index < expression.length) {
    const character = expression[index]

    if (/\s/.test(character)) {
      index += 1
      continue
    }

    if (/\d|\./.test(character)) {
      let end = index + 1

      while (end < expression.length && /[\d.]/.test(expression[end])) {
        end += 1
      }

      tokens.push({ type: 'number', value: Number.parseFloat(expression.slice(index, end)) })
      index = end
      continue
    }

    if (/[a-z]/i.test(character)) {
      let end = index + 1

      while (end < expression.length && /[a-z]/i.test(expression[end])) {
        end += 1
      }

      tokens.push({ type: 'identifier', value: expression.slice(index, end) })
      index = end
      continue
    }

    if ('+-*/%^()!'.includes(character)) {
      tokens.push({ type: 'operator', value: character })
      index += 1
      continue
    }

    throw new Error(`Unexpected character: ${character}`)
  }

  return tokens
}

function toRpn(tokens) {
  const output = []
  const operators = []
  let previousToken = null

  for (const token of tokens) {
    if (token.type === 'number') {
      output.push(token)
      previousToken = token
      continue
    }

    if (token.type === 'identifier') {
      if (token.value === 'pi') {
        output.push({ type: 'number', value: Math.PI })
      } else if (token.value === 'e') {
        output.push({ type: 'number', value: Math.E })
      } else if (FUNCTION_NAMES.has(token.value)) {
        operators.push(token)
      } else {
        throw new Error(`Unknown identifier: ${token.value}`)
      }

      previousToken = token
      continue
    }

    if (token.value === '(') {
      if (
        previousToken &&
        (previousToken.type === 'number' || previousToken.value === ')' || previousToken.value === '!')
      ) {
        while (
          operators.length > 0 &&
          PRECEDENCE[operators[operators.length - 1].value] >= PRECEDENCE['*']
        ) {
          output.push(operators.pop())
        }

        operators.push({ type: 'operator', value: '*' })
      }

      operators.push(token)
      previousToken = token
      continue
    }

    if (token.value === ')') {
      while (operators.length > 0 && operators[operators.length - 1].value !== '(') {
        output.push(operators.pop())
      }

      if (operators.length === 0) {
        throw new Error('Mismatched parentheses')
      }

      operators.pop()

      if (operators.length > 0 && operators[operators.length - 1].type === 'identifier') {
        output.push(operators.pop())
      }

      previousToken = token
      continue
    }

    let operatorValue = token.value

    if (
      operatorValue === '-' &&
      (!previousToken || (previousToken.type === 'operator' && previousToken.value !== '!') || previousToken.value === '(')
    ) {
      operatorValue = 'u-'
    }

    const currentPrecedence = PRECEDENCE[operatorValue]

    if (typeof currentPrecedence !== 'number') {
      throw new Error(`Unsupported operator: ${operatorValue}`)
    }

    while (operators.length > 0) {
      const top = operators[operators.length - 1]

      if (top.type === 'identifier') {
        output.push(operators.pop())
        continue
      }

      if (top.value === '(') {
        break
      }

      const topPrecedence = PRECEDENCE[top.value]
      const shouldPop = RIGHT_ASSOCIATIVE.has(operatorValue)
        ? topPrecedence > currentPrecedence
        : topPrecedence >= currentPrecedence

      if (!shouldPop) {
        break
      }

      output.push(operators.pop())
    }

    operators.push({ type: 'operator', value: operatorValue })
    previousToken = { type: 'operator', value: operatorValue }
  }

  while (operators.length > 0) {
    const operator = operators.pop()

    if (operator.value === '(' || operator.value === ')') {
      throw new Error('Mismatched parentheses')
    }

    output.push(operator)
  }

  return output
}

function applyFactorial(value) {
  if (!Number.isInteger(value) || value < 0) {
    throw new Error('Factorial requires a non-negative integer')
  }

  let result = 1

  for (let index = 2; index <= value; index += 1) {
    result *= index
  }

  return result
}

function evaluateRpn(tokens, angleMode) {
  const stack = []
  const useRadians = angleMode === 'RAD'

  const applyTrig = (method, value) => {
    const input = useRadians ? value : (value * Math.PI) / 180
    return Math[method](input)
  }

  for (const token of tokens) {
    if (token.type === 'number') {
      stack.push(token.value)
      continue
    }

    if (token.type === 'identifier') {
      const value = stack.pop()

      if (typeof value !== 'number') {
        throw new Error('Missing function argument')
      }

      switch (token.value) {
        case 'sin':
          stack.push(applyTrig('sin', value))
          break
        case 'cos':
          stack.push(applyTrig('cos', value))
          break
        case 'tan':
          stack.push(applyTrig('tan', value))
          break
        case 'asin':
          stack.push(useRadians ? Math.asin(value) : (Math.asin(value) * 180) / Math.PI)
          break
        case 'acos':
          stack.push(useRadians ? Math.acos(value) : (Math.acos(value) * 180) / Math.PI)
          break
        case 'atan':
          stack.push(useRadians ? Math.atan(value) : (Math.atan(value) * 180) / Math.PI)
          break
        case 'sqrt':
          stack.push(Math.sqrt(value))
          break
        case 'cbrt':
          stack.push(Math.cbrt(value))
          break
        case 'ln':
          stack.push(Math.log(value))
          break
        case 'log':
          stack.push(Math.log10(value))
          break
        case 'exp':
          stack.push(Math.exp(value))
          break
        case 'abs':
          stack.push(Math.abs(value))
          break
        default:
          throw new Error(`Unsupported function: ${token.value}`)
      }

      continue
    }

    if (token.value === '!') {
      const value = stack.pop()

      if (typeof value !== 'number') {
        throw new Error('Missing factorial argument')
      }

      stack.push(applyFactorial(value))
      continue
    }

    if (token.value === 'u-') {
      const value = stack.pop()

      if (typeof value !== 'number') {
        throw new Error('Missing negation argument')
      }

      stack.push(-value)
      continue
    }

    const right = stack.pop()
    const left = stack.pop()

    if (typeof left !== 'number' || typeof right !== 'number') {
      throw new Error('Missing operand')
    }

    switch (token.value) {
      case '+':
        stack.push(left + right)
        break
      case '-':
        stack.push(left - right)
        break
      case '*':
        stack.push(left * right)
        break
      case '/':
        stack.push(left / right)
        break
      case '%':
        stack.push(left % right)
        break
      case '^':
        stack.push(left ** right)
        break
      default:
        throw new Error(`Unsupported operator: ${token.value}`)
    }
  }

  if (stack.length !== 1) {
    throw new Error('Invalid expression')
  }

  return stack[0]
}

function evaluateExpression(expression, angleMode) {
  const sanitized = expression
    .replace(/π/g, 'pi')
    .replace(/×/g, '*')
    .replace(/÷/g, '/')
    .replace(/−/g, '-')

  const tokens = tokenize(sanitized)
  const rpn = toRpn(tokens)

  return evaluateRpn(rpn, angleMode)
}

function App() {
  const [expression, setExpression] = useState('')
  const [result, setResult] = useState('0')
  const [angleMode, setAngleMode] = useState('DEG')
  const [error, setError] = useState('')

  const preview = useMemo(() => {
    if (!expression) {
      return 'Ready'
    }

    return expression.replaceAll('*', '×').replaceAll('/', '÷')
  }, [expression])

  const commitCalculation = useCallback(
    (nextExpression, nextMode = angleMode) => {
      if (!nextExpression) {
        setResult('0')
        setError('')
        return
      }

      try {
        const evaluated = evaluateExpression(nextExpression, nextMode)
        const formatted = formatNumber(evaluated)

        setResult(formatted)
        setError('')
      } catch (calculationError) {
        setResult('Error')
        setError(calculationError instanceof Error ? calculationError.message : 'Invalid expression')
      }
    },
    [angleMode],
  )

  const appendValue = useCallback(
    (value) => {
      if (value === 'AC') {
        setExpression('')
        setResult('0')
        setError('')
        return
      }

      if (value === 'DEL') {
        setExpression((currentExpression) => {
          const nextExpression = currentExpression.slice(0, -1)
          commitCalculation(nextExpression)
          return nextExpression
        })
        return
      }

      if (value === 'MODE') {
        setAngleMode((currentMode) => {
          const nextMode = currentMode === 'DEG' ? 'RAD' : 'DEG'
          commitCalculation(expression, nextMode)
          return nextMode
        })
        return
      }

      if (value === '+/-') {
        setExpression((currentExpression) => {
          if (!currentExpression) {
            commitCalculation('-')
            return '-'
          }

          const nextExpression = currentExpression.startsWith('-')
            ? currentExpression.slice(1)
            : `-${currentExpression}`
          commitCalculation(nextExpression)
          return nextExpression
        })
        return
      }

      if (value === '=') {
        commitCalculation(expression)
        return
      }

      setExpression((currentExpression) => {
        let nextExpression = currentExpression
        const needsMultiplication =
          currentExpression &&
          value !== ')' &&
          value !== '!' &&
          currentExpression !== '(' &&
          /[\d.)!a-z]/i.test(currentExpression.slice(-1)) &&
          (value.startsWith('sin') ||
            value.startsWith('cos') ||
            value.startsWith('tan') ||
            value.startsWith('asin') ||
            value.startsWith('acos') ||
            value.startsWith('atan') ||
            value.startsWith('sqrt') ||
            value.startsWith('ln') ||
            value.startsWith('log') ||
            value.startsWith('exp') ||
            value === 'pi' ||
            value === 'e' ||
            value === '(' ||
            /^\d|\./.test(value))

        if (needsMultiplication) {
          nextExpression += '*'
        }

        if (value === '^2') {
          nextExpression += '^2'
        } else if (value === '1/(') {
          nextExpression += '1/('
        } else if (value === 'pi') {
          nextExpression += 'pi'
        } else if (value === 'e') {
          nextExpression += 'e'
        } else {
          nextExpression += value
        }

        commitCalculation(nextExpression)
        return nextExpression
      })
    },
    [commitCalculation, expression],
  )

  useEffect(() => {
    const handleKeyDown = (event) => {
      const { key } = event

      if (/^\d$/.test(key) || ['+', '-', '*', '/', '%', '.', '(', ')', '^'].includes(key)) {
        event.preventDefault()
        appendValue(key)
        return
      }

      if (key === 'Enter' || key === '=') {
        event.preventDefault()
        appendValue('=')
        return
      }

      if (key === 'Backspace') {
        event.preventDefault()
        appendValue('DEL')
        return
      }

      if (key === 'Escape') {
        event.preventDefault()
        appendValue('AC')
      }
    }

    window.addEventListener('keydown', handleKeyDown)

    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [appendValue])

  return (
    <main className="calculator-shell">
      <div className="background-orb background-orb-a" aria-hidden="true" />
      <div className="background-orb background-orb-b" aria-hidden="true" />

      <section className="calculator-panel" aria-label="Scientific calculator">
        <header className="panel-header">
          <div>
            <p className="eyebrow">Neural Math Console</p>
            <h1>Scientific Calculator</h1>
          </div>
          <div className="mode-badge" aria-live="polite">
            {angleMode}
          </div>
        </header>

        <section className="display" aria-live="polite" aria-atomic="true">
          <div className="display-label">Expression</div>
          <div className="display-expression">{preview}</div>
          <div className={`display-result ${error ? 'has-error' : ''}`}>{result}</div>
          <div className="display-note">
            {error || 'Use the keypad or keyboard to compute advanced expressions.'}
          </div>
        </section>

        <section className="keypad" aria-label="Calculator buttons">
          {BUTTON_ROWS.map((row) =>
            row.map((button) => (
              <button
                key={button.label}
                type="button"
                className={`key key-${button.variant ?? 'default'}`}
                onClick={() => appendValue(button.value)}
                aria-label={button.label}
              >
                {button.label}
              </button>
            )),
          )}
        </section>
      </section>
    </main>
  )
}

export default App
