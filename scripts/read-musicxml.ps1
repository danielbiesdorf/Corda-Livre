param([Parameter(Mandatory=$true)][string]$InputPath,[string]$PartId='P1',[int]$Staff=1)
$ErrorActionPreference='Stop'
[Console]::OutputEncoding = New-Object System.Text.UTF8Encoding($false)
function Read-SafeXml([string]$text) {
  if($text.Length -gt 10485760 -or $text -match '<!ENTITY') { throw 'XML is too large or declares entities.' }
  $settings=New-Object System.Xml.XmlReaderSettings
  $settings.DtdProcessing=[System.Xml.DtdProcessing]::Ignore
  $settings.XmlResolver=$null
  $settings.MaxCharactersInDocument=10485760
  $reader=[System.Xml.XmlReader]::Create((New-Object System.IO.StringReader($text)),$settings)
  try { $doc=New-Object System.Xml.XmlDocument; $doc.XmlResolver=$null; $doc.Load($reader); return ,$doc } finally { $reader.Dispose() }
}
function Text($node,[string]$path,[string]$fallback='') { $item=$node.SelectSingleNode($path); if($null -eq $item){return $fallback};return [string]$item.InnerText }
function Number($node,[string]$path,[double]$fallback=0) {
  $value=Text $node $path ''
  if($value -eq ''){return $fallback}
  return [double]::Parse($value,[Globalization.CultureInfo]::InvariantCulture)
}
$file=Get-Item -LiteralPath $InputPath
if($file.Length -gt 10485760){throw 'Input exceeds 10 MB.'}
if($file.Extension.ToLowerInvariant() -eq '.mxl') {
  Add-Type -AssemblyName System.IO.Compression.FileSystem
  $zip=[IO.Compression.ZipFile]::OpenRead($file.FullName)
  try {
    if($zip.Entries.Count -gt 200){throw 'Too many ZIP entries.'}
    $container=$zip.GetEntry('META-INF/container.xml')
    if($null -eq $container -or $container.Length -gt 65536){throw 'Invalid MXL container.'}
    $stream=New-Object IO.StreamReader($container.Open())
    try {$containerXml=Read-SafeXml $stream.ReadToEnd()} finally {$stream.Dispose()}
    $rootFile=$containerXml.SelectSingleNode('//*[local-name()="rootfile"]')
    $entry=$zip.GetEntry($rootFile.GetAttribute('full-path'))
    if($null -eq $entry -or $entry.Length -gt 10485760){throw 'Invalid or oversized MXL score.'}
    $stream=New-Object IO.StreamReader($entry.Open())
    try {$doc=Read-SafeXml $stream.ReadToEnd()} finally {$stream.Dispose()}
  } finally {$zip.Dispose()}
} else {$doc=Read-SafeXml ([IO.File]::ReadAllText($file.FullName))}
$root=$doc.DocumentElement
if($root.Name -ne 'score-partwise' -or $root.NamespaceURI -ne ''){throw 'Only unnamespaced MusicXML score-partwise is supported.'}
$parts=@($root.SelectNodes('part'))
$part=$parts | Where-Object {$_.GetAttribute('id') -eq $PartId} | Select-Object -First 1
if($null -eq $part){throw 'Requested part not found.'}
$measures=@($part.SelectNodes('measure'))
if($measures.Count -gt 5000){throw 'Too many measures.'}
$divisions=1.0;$beats=4;$unit=4;$transpose=0;$graces=0;$unpitched=0
$results=New-Object System.Collections.Generic.List[object]
$tempos=New-Object System.Collections.Generic.List[object]
$unsupported=New-Object System.Collections.Generic.List[string]
$steps=@{C=0;D=2;E=4;F=5;G=7;A=9;B=11}
foreach($measure in $measures) {
  $cursor=0.0;$extent=0.0;$lastStart=0.0
  $notes=New-Object System.Collections.Generic.List[object]
  foreach($item in $measure.ChildNodes) {
    switch($item.Name) {
      'attributes' {
        $divisions=Number $item 'divisions' $divisions
        if($divisions -le 0){throw 'Invalid divisions.'}
        if($item.SelectSingleNode('time')){
          $beatText=Text $item 'time/beats' ''
          if($beatText -notmatch '^\d+$'){throw 'Additive or senza-misura meter is unsupported.'}
          $beats=[int]$beatText;$unit=[int](Number $item 'time/beat-type' 4)
        }
        if($item.SelectSingleNode('transpose')){$transpose=(Number $item 'transpose/chromatic' 0)+12*(Number $item 'transpose/octave-change' 0)}
      }
      'backup' {$cursor-=(Number $item 'duration' 0)/$divisions;if($cursor -lt -0.000001){throw 'Backup before measure start.'};if([Math]::Abs($cursor) -lt 0.000001){$cursor=0}}
      'forward' {$cursor+=(Number $item 'duration' 0)/$divisions;$extent=[Math]::Max($extent,$cursor)}
      'direction' {
        foreach($sound in $item.SelectNodes('.//sound')) {
          if($sound.HasAttribute('tempo')){$tempos.Add(@{quarterBpm=[double]::Parse($sound.GetAttribute('tempo'),[Globalization.CultureInfo]::InvariantCulture);measure=$measure.GetAttribute('number');at=$cursor})}
          foreach($key in @('dacapo','dalsegno','tocoda','fine')){if($sound.HasAttribute($key)){$unsupported.Add('Playback jump: '+$key)}}
        }
      }
      'sound' {
        if($item.HasAttribute('tempo')){$tempos.Add(@{quarterBpm=[double]::Parse($item.GetAttribute('tempo'),[Globalization.CultureInfo]::InvariantCulture);measure=$measure.GetAttribute('number');at=$cursor})}
        foreach($key in @('dacapo','dalsegno','tocoda','fine')){if($item.HasAttribute($key)){$unsupported.Add('Playback jump: '+$key)}}
      }
      'note' {
        $selectedStaff=[int](Number $item 'staff' 1)
        if($item.SelectSingleNode('grace')) {if($selectedStaff -eq $Staff){$graces++};break}
        $duration=(Number $item 'duration' 0)/$divisions
        if($duration -le 0){throw 'A measured note/rest has no positive duration.'}
        $isChord=$null -ne $item.SelectSingleNode('chord')
        $start=$cursor;if($isChord){$start=$lastStart}else{$lastStart=$start;$cursor+=$duration}
        $extent=[Math]::Max($extent,$start+$duration)
        if($selectedStaff -ne $Staff -or $item.SelectSingleNode('rest')){break}
        if($item.SelectSingleNode('unpitched')){$unpitched++;break}
        $step=Text $item 'pitch/step' ''
        if(-not $steps.ContainsKey($step)){throw 'Invalid pitched note.'}
        $alter=Number $item 'pitch/alter' 0
        if($alter -ne [Math]::Round($alter)){throw 'Microtonal pitches are unsupported.'}
        $midi=12*((Number $item 'pitch/octave' 4)+1)+$steps[$step]+$alter+$transpose
        $tieTypes=@($item.SelectNodes('tie') | ForEach-Object {$_.GetAttribute('type')})
        $notes.Add(@{midi=$midi;at=$start;duration=$duration;voice=(Text $item 'voice' '1');tieStart=($tieTypes -contains 'start');tieStop=($tieTypes -contains 'stop')})
      }
      'measure-style' {$unsupported.Add('Measure style repeat')}
    }
  }
  if($extent -le 0){throw 'Empty measure or unsupported measure repeat.'}
  if($measure.SelectNodes('.//measure-repeat|.//beat-repeat|.//multiple-rest').Count -gt 0){$unsupported.Add('Condensed measures/repeats')}
  $forward=$measure.SelectSingleNode('barline/repeat[@direction="forward"]')
  $backward=$measure.SelectSingleNode('barline/repeat[@direction="backward"]')
  $ending=$measure.SelectSingleNode('barline/ending[@type="start"]')
  $endingEnd=$measure.SelectSingleNode('barline/ending[@type="stop" or @type="discontinue"]')
  $endingNumbers=@();if($ending){$endingNumbers=@($ending.GetAttribute('number').Split(',') | ForEach-Object {[int]$_.Trim()})}
  $times=2;if($backward -and $backward.HasAttribute('times')){$times=[int]$backward.GetAttribute('times')}
  $results.Add(@{number=$measure.GetAttribute('number');quarters=$extent;beatsPerBar=$beats;beatUnit=$unit;notes=@($notes.ToArray());repeatStart=($null -ne $forward);repeatEnd=($null -ne $backward);repeatTimes=$times;endingStart=$endingNumbers;endingEnd=($null -ne $endingEnd)})
}
$output=@{version=1;title=(Text $root 'work/work-title' '');composer=(Text $root 'identification/creator[@type="composer"]' '');rights=(Text $root 'identification/rights' '');parts=@($parts | ForEach-Object {$_.GetAttribute('id')});part=$PartId;staff=$Staff;graceNotesOmitted=$graces;unpitchedOmitted=$unpitched;tempos=@($tempos.ToArray());unsupported=@($unsupported.ToArray());measures=@($results.ToArray())}
$output | ConvertTo-Json -Depth 30 -Compress
