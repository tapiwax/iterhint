<script>
 import {iterHint} from '@iterhint/svelte'
 let {tasks}=$props()
 let n=$state(0)
</script>
<button use:iterHint={{tasks, initial:n, searchable:true}}>Help</button>
<button data-iterhint="save" onclick={()=>n++}>Save</button>
