import { faq } from './assistant'
import { Chat } from './AssistantChat'
export { Chat }
import { useRef, useState } from 'react'
import { Route, MapPin, MessageCircle, Phone, RotateCcw, Trash2 } from 'lucide-react'
import { clinics, hotlines } from './contacts'
import { ClinicMap } from './clinicMap'
import { External, Link, Notice, PageTitle, Speak, Sources } from './ui'
import { Disclosure } from './disclosure'
import { Consultation } from './education'
import { dest, useApp } from './state'

function PhoneLink({ phone }: { phone: string }) {
  return (
    <a className="btn primary" href={'tel:' + phone.replace(/[^+\d]/g, '')}>
      <Phone />
      {phone}
    </a>
  )
}
export function Hotlines() {
  return (
    <>
      <PageTitle
        title="Горячие линии"
        desc="Экстренная и психологическая помощь в России, консультации по ОМС в Санкт-Петербурге. Нажмите на номер для звонка с телефона."
      />
      {hotlines.map(({ service, name, url, phone }) => (
        <section className="panel flow tight" key={phone}>
          <h2>{name}</h2>
          <p>{service}</p>
          <div className="row">
            <PhoneLink phone={phone} />
            <Sources>
              <External url={url}>Официальный сайт службы</External>
            </Sources>
          </div>
        </section>
      ))}
      <Link to="clinics" kind="textlink" />
    </>
  )
}
type Clinic = (typeof clinics)[number]
function point(clinic: Clinic) {
  return clinic.location.lon + ',' + clinic.location.lat
}
function routeLink(clinic: Clinic) {
  return 'https://yandex.ru/maps/?rtext=~' + clinic.location.lat + ',' + clinic.location.lon + '&rtt=mt'
}
const markers = clinics.map((c) => point(c) + ',flag').join('~')
function mapQuery(clinic?: Clinic) {
  return (
    '?ll=' +
    (clinic ? point(clinic) + '&z=17' : '30.3587,59.940226&z=11') +
    '&pt=' +
    markers +
    '&lang=ru_RU'
  )
}
export function Clinics() {
  const { arg } = useApp()
  const [loaded, show] = useState(false)
  const [index, focus] = useState(-1)
  const [revision, reset] = useState(0)
  const atlas = useRef<HTMLElement>(null)
  const selected = clinics[index]
  function showMap(i: number, scroll = false) {
    show(true)
    focus(i)
    reset((n) => n + 1)
    if (scroll)
      requestAnimationFrame(() => {
        atlas.current?.focus({ preventScroll: true })
        atlas.current?.scrollIntoView({ block: 'start' })
      })
  }
  return (
    <>
      <PageTitle
        title="Клиники Санкт-Петербурга"
        desc="Три учреждения, где можно обсудить вопросы памяти и внимания. Уточните условия приёма, стоимость и необходимость направления до визита."
      />
      <Sources label="Как проверить лицензию">
        <p>
          Сведения о лицензиях взяты с сайтов учреждений. Перед визитом проверьте актуальный статус в{' '}
          <External url="https://roszdravnadzor.gov.ru/services/licenses">
            реестре Росздравнадзора
          </External>
          .
        </p>
      </Sources>
      <section
        className="panel flow tight clinic-atlas"
        tabIndex={-1}
        ref={atlas}
        aria-label="Карта клиник"
      >
        <h2>Клиники на карте</h2>
        <p>
          Выберите флажок, чтобы перейти к карточке клиники. Если вы откроете общую карту, Яндекс получит
          координаты клиник. Ваши результаты и записи останутся на устройстве.
        </p>
        <nav className="clinic-tabs" aria-label="Перейти к карточке клиники">
          {clinics.map((c) => (
            <a
              key={c.plan}
              href={dest('clinics', c.plan)}
              aria-current={arg === c.plan ? 'location' : undefined}
              aria-label={c.address + ' · ' + c.name}
            >
              <svg viewBox="0 0 56 56" aria-hidden="true">
                <path
                  d="M5 51V4H53L44 20L53 36H5"
                  fill="var(--action)"
                  stroke="var(--btntext)"
                  strokeWidth="3"
                  strokeLinejoin="round"
                />
                <path d="M5 53V4" stroke="var(--action)" strokeWidth="4" />
                <text
                  x="25"
                  y="26"
                  textAnchor="middle"
                  fill="var(--btntext)"
                  fontWeight="600"
                  fontSize="18"
                >
                  {c.address.split('д. ')[1]}
                </text>
              </svg>
              {c.address.split(', ')[1]}
            </a>
          ))}
        </nav>
        <div className="row">
          <button className="btn primary" onClick={() => showMap(-1)}>
            <MapPin />
            {loaded ? 'Показать все клиники' : 'Показать общую карту'}
          </button>
          {loaded && (
            <button
              className="textlink"
              onClick={() => {
                show(false)
                focus(-1)
              }}
            >
              Скрыть карту
            </button>
          )}
        </div>
        {loaded && (
          <>
            <iframe
              key={revision}
              title={'Яндекс Карты · ' + (selected?.address ?? 'Все три клиники')}
              referrerPolicy="no-referrer"
              src={'https://yandex.ru/map-widget/v1/' + mapQuery(selected)}
            />
            <div className="flow tight" role="status">
              {selected && (
                <>
                  <h3>{selected.name}</h3>
                  <p>{selected.address}</p>
                  <div className="row">
                    <PhoneLink phone={selected.phone} />
                    <a
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn outline"
                      href={routeLink(selected)}
                    >
                      <Route />
                      Построить маршрут
                    </a>
                  </div>
                </>
              )}
              <External url={'https://yandex.ru/maps/' + mapQuery(selected)}>
                Открыть в Яндекс Картах
              </External>
            </div>
          </>
        )}
      </section>
      {clinics.map((clinic, i) => {
        const { service, name, url, license, proof, phone, address } = clinic
        return (
          <section
            className="panel flow tight clinic-card"
            key={clinic.plan}
            id={dest('clinics', clinic.plan).slice(1)}
            tabIndex={-1}
            aria-labelledby={'clinic-title-' + clinic.plan}
          >
            <div className="clinic-overview">
              <div className="flow tight">
                <h2 id={'clinic-title-' + clinic.plan}>{name}</h2>
                <p className="clinic-address">
                  <MapPin aria-hidden="true" />
                  <span>{address}</span>
                </p>
                <p>{service}</p>
                <Sources label="Сайт клиники и лицензия">
                  <External url={url}>Сайт клиники</External>
                  <External url={proof}>Лицензия {license}</External>
                </Sources>
                <div className="row clinic-actions">
                  <PhoneLink phone={phone} />
                  <button className="btn outline" onClick={() => showMap(i, true)}>
                    <MapPin />
                    На общей карте
                  </button>
                  <a
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn outline"
                    href={routeLink(clinic)}
                    aria-label={'Построить маршрут в Яндекс Картах · ' + address}
                  >
                    <Route />
                    Построить маршрут
                  </a>
                </div>
              </div>
              <ClinicMap clinic={clinic} />
            </div>
          </section>
        )
      })}
      <p className="muted">Данные схем — © OpenStreetMap, ODbL 1.0 · openstreetmap.org/copyright</p>
    </>
  )
}

export function Assistance({ short = false }: { short?: boolean }) {
  const { guide, open, prefs, canTrain, startTour } = useApp()
  return (
    <div className="flow">
      {!short && (
        <PageTitle
          title="Информационная поддержка"
          desc="Помощь с сайтом, подготовка к визиту и контакты служб."
        />
      )}
      {guide && (
        <Speak
          text={faq
            .slice(0, 3)
            .map((a) => a.join(' '))
            .join(' ')}
        />
      )}
      {canTrain && (
        <div className="row">
          <button className="btn primary repeat-tour" onClick={() => startTour()}>
            Повторить обучение
          </button>
          <Link to="welcome" kind="btn outline">
            Пройти знакомство заново
          </Link>
        </div>
      )}
      <div className={short ? 'help-questions' : 'panel help-questions'}>
        <h3>Помощь с сайтом</h3>
        {faq.map(([q, a]) => (
          <Disclosure key={q} label={q}>
            <p>{a}</p>
          </Disclosure>
        ))}
      </div>
      <div className="row">
        {!guide && prefs.mode && (
          <button className="btn primary" onClick={() => open('chat')}>
            <MessageCircle />
            Задать вопрос
          </button>
        )}
        {short && (
          <Link to="help" kind="btn outline">
            Вся помощь
          </Link>
        )}
        <Link to="clinics" kind="textlink" />
        <Link to="hotlines" kind="textlink" />
      </div>
      {!short && (
        <>
          <Consultation />
          <Link kind="textlink" to="family">
            Поддержка для близких
          </Link>
        </>
      )}
    </div>
  )
}

export function ChatPage() {
  return (
    <>
      <PageTitle title="Информационный помощник" />
      <Chat />
      <Notice />
    </>
  )
}
export function Remember() {
  const { prefs, change } = useApp()
  return (
    <div className="flow tight">
      <label className="check">
        <input
          type="checkbox"
          checked={prefs.remember}
          onChange={(e) => change({ remember: e.target.checked })}
        />
        Сохранять записи в этом браузере
      </label>
      <p className="muted">
        {prefs.remember
          ? 'Ответы, уточнения к разбору, рисунки, прикреплённые PDF, избранное, план и дневник останутся на этом устройстве. Любой, кто пользуется этим профилем, сможет их прочитать.'
          : 'История, избранное, план и дневник доступны до обновления или закрытия вкладки. При отключении сохранения копия в браузере удаляется.'}
      </p>
    </div>
  )
}
export function Privacy() {
  const { clear, open } = useApp()
  const [state, set] = useState('idle')
  return (
    <>
      <PageTitle
        title="Кон­фи­ден­ци­аль­ность"
        desc="Не указывайте имена, телефоны и адреса. Перед загрузкой PDF удалите из него персональные сведения."
      />
      <section className="panel flow">
        <h2>Ваши данные</h2>
        <Remember />
        <p>
          Режим, тема, контраст, размер шрифта и выбор сохранения запоминаются локально. Переписка
          существует только в памяти открытой страницы. Временные записи не переживают перезагрузку. При
          запрете локального хранилища настройки могут сбрасываться.
        </p>
        {state === 'ask' ? (
          <div className="flow" role="alert">
            <p>Удалить историю, PDF, избранное, план, дневник и переписку? Отменить удаление нельзя.</p>
            <div className="row">
              <button
                className="btn primary"
                onClick={() => {
                  clear()
                  set('done')
                }}
              >
                Да, удалить всё
              </button>
              <button className="btn outline" onClick={() => set('idle')}>
                Отмена
              </button>
            </div>
          </div>
        ) : (
          <button className="btn outline" onClick={() => set('ask')}>
            <Trash2 />
            Удалить все данные
          </button>
        )}
        {state === 'done' && (
          <p role="status">
            Записи очищены. Экспортированные файлы удаляются отдельно на вашем устройстве.
          </p>
        )}
      </section>
      <section className="panel flow tight">
        <h2>Сброс сайта</h2>
        <p>Удалить записи и настройки в этом браузере и вернуться к приветствию.</p>
        <button
          type="button"
          className="btn outline"
          aria-haspopup="dialog"
          onClick={() => open('restart')}
        >
          <RotateCcw aria-hidden="true" />
          Начать заново
        </button>
      </section>
      <section className="panel flow tight">
        <h2>Внешние сервисы</h2>
        <p>
          Сайт не отправляет ваши ответы, рисунки, PDF и сообщения на серверы. Ссылки открывают другие
          сайты, где применяются их правила. При открытии внешних ссылок или карты внешние сервисы
          получают технические сведения о подключении. Озвучивание общих инструкций использует голосовую
          службу вашего устройства или браузера.
        </p>
        <p>
          Хранилище браузера не предназначено для медицинских данных. Для работы с такими данными
          требуется отдельная проверка правовых оснований, защиты медицинской информации, сроков хранения
          и соблюдения применимых норм, включая GDPR.
        </p>
      </section>
    </>
  )
}
