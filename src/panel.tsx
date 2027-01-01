import { atom, Badge, Button, Card, CodeView, Grid, Heading, Image, Input, Row, Select, Stack, Text, read, set } from 'orca'
import { themes, emotes } from './catalog'

const theme=atom('anime-brown')
const bot=atom('')
const mode=atom('both')
const initCommand="$orcaProfile = if ($env:ORCA_USER_DATA_PATH) { $env:ORCA_USER_DATA_PATH } else { Join-Path $env:APPDATA 'orca' }; $p = @('plugins/larosel.cute-emotes','plugins/local.cute-emotes') | ForEach-Object { Join-Path $orcaProfile $_ } | Where-Object { Test-Path -LiteralPath (Join-Path $_ 'current') } | Select-Object -First 1; if (!$p) { throw 'Anime Bot Emotes is not installed' }; $v = (Get-Content -LiteralPath (Join-Path $p 'current') -Raw).Trim(); if ($v -notmatch '^[a-f0-9]{64}$') { throw 'Invalid installed plugin version pointer' }; $s = Join-Path (Join-Path $p $v) 'scripts/configure-bot.mjs'; "
export default function Panel() {
  const t=read(theme), id=read(bot).trim(), both=read(mode)==='both'
  const chosen=themes.find(c=>c.id===t)!
  const valid=/^[A-Za-z0-9_][A-Za-z0-9_-]*$/.test(id)
  const args=' --bot '+id+' --character '+t+(both?' --avatar':'')
  const cmd=valid?initCommand+'node $s'+args:'봇 ID를 입력하세요. 아래 목록 확인 명령에서 실제 폴더 ID를 확인할 수 있습니다.'
  const request=valid?[
    '이 PC의 Orca Anime Bot Emotes 플러그인에서 봇 '+id+'에 '+chosen.label+' ('+t+') 캐릭터를 적용해 주세요.',
    both?'프로필 이미지와 200×150px 감정 스티커, 대화/토론/협업 지침을 함께 적용하세요.':'200×150px 감정 스티커와 지침만 적용하고 기존 프로필 이미지는 유지하세요.',
    '다른 봇의 설정은 건드리지 말고, 적용 전에 봇 ID가 로컬에 있는지 확인하세요. 기존 지침 및 프로필은 백업해야 합니다.',
    '이미 설치된 플러그인 번들만 사용하세요. 다음 PowerShell 명령을 실행하고 결과를 검증하세요. 실행 승인이 필요한 경우 정상 승인 절차를 따르세요.',
    cmd
  ].join('\n'):'먼저 적용할 봇 ID를 입력하세요.'
  return <Stack gap="md">
    <Row justify="between" align="center"><Heading>Anime Bot Emotes</Heading><Badge tone="accent">{themes.length} × {emotes.length}</Badge></Row>
    <Text muted>캐릭터별 200×150px 채팅 스티커와 512px 프로필. 명령 복사 또는 에이전트 요청으로 봇별 적용할 수 있습니다.</Text>
    <Input label="적용할 봇의 폴더 ID" placeholder="예: astra-6-3, claude, sol" value={read(bot)} onChange={v=>set(bot,v)}/>
    <Select label="캐릭터" value={t} options={themes.map(c=>({value:c.id,label:c.label}))} onChange={v=>set(theme,v)}/>
    <Card title="캐릭터 선택">
      <Grid columns={4} gap="xs">{themes.map(c=><Stack key={c.id} align="center" gap="xs">
        <Image src={'assets/'+c.id+'/avatar.png'} alt={c.label} size="sm" fit="contain"/>
        <Button variant={c.id===t?'solid':'ghost'} size="xs" onPress={()=>set(theme,c.id)}>{c.label}</Button>
      </Stack>)}</Grid>
    </Card>
    <Card title="프로필 이미지"><Stack align="center" gap="sm"><Image src={'assets/'+t+'/avatar.png'} alt={chosen.label} size="md" fit="contain"/><Text>{chosen.label}</Text></Stack></Card>
    <Select label="적용 범위" value={read(mode)} options={[{value:'both',label:'프로필 이미지 + 감정 스티커'},{value:'stickers',label:'감정 스티커만'}]} onChange={v=>set(mode,v)}/>
    <Heading level={3}>에이전트에게 보낼 요청</Heading>
    <Text muted size="xs">아래 요청을 복사해서 실행 권한이 있는 로컬 에이전트에게 보내세요. 플러그인에는 별도 코드 실행 권한이 필요하지 않습니다.</Text>
    <CodeView code={request} language="text" wrap maxHeight="lg"/>
    <Heading level={3}>직접 적용 명령 (PowerShell)</Heading>
    <CodeView code={cmd} language="powershell" wrap/>
    <Heading level={3}>현재 봇 목록 및 캐릭터 확인</Heading>
    <CodeView code={initCommand+'node $s --assignments'} language="powershell" wrap/>
    <Card title="채팅 표정 18종 미리보기">
      <Image src={'assets/'+t+'/sheet.jpg'} alt={chosen.label+' 표정 18종'} size="full" fit="contain"/>
      <Text muted size="xs">오르카의 패널 이미지 캐시 한도를 넘지 않도록 한 장에 표시합니다. 채팅에서는 각 표정이 독립적인 200×150 PNG입니다.</Text>
    </Card>
  </Stack>
}
